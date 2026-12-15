import React, { useCallback, useEffect, useRef, useState } from 'react';
import { APIProvider, AdvancedMarker, Map as GoogleMap, Pin } from '@vis.gl/react-google-maps';
import {
  AlertCircle,
  ArrowLeft,
  Check,
  ExternalLink,
  Loader2,
  MapPin,
  Navigation,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import { useFirebase } from '../contexts/FirebaseContext';
import { LocationMetadata } from '../types/chat';
import { PoweredByEcoFooter } from './PoweredByEcoFooter';

interface LocationPickerPageProps {
  onConfirm: (location: LocationMetadata) => void;
  onBackToChat: () => void;
}

const STORAGE_KEY = 'ucs_map_search_history';
const MAX_HISTORY = 7;
const GOOGLE_MAPS_API_KEY = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '').trim();
const DEFAULT_OVERVIEW_CENTER = { lat: 20.5937, lng: 78.9629 };

interface GeocodeSuggestion {
  placeId: string;
  name: string;
  address: string;
  latitude: number;
  longitude: number;
}

function isIframeContext(): boolean {
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

export const LocationPickerPage: React.FC<LocationPickerPageProps> = ({
  onConfirm,
  onBackToChat,
}) => {
  const { getIdToken } = useFirebase();

  const [isDetectingGps, setIsDetectingGps] = useState(false);
  const [isSearchingPlace, setIsSearchingPlace] = useState(false);
  const [gpsCoords, setGpsCoords] = useState<{ latitude: number; longitude: number } | null>(null);
  const [cameraCenter, setCameraCenter] = useState<{ lat: number; lng: number }>(DEFAULT_OVERVIEW_CENTER);
  const [cameraZoom, setCameraZoom] = useState<number>(4);
  const [selectedPlaceName, setSelectedPlaceName] = useState('');
  const [selectedPlaceAddress, setSelectedPlaceAddress] = useState('');
  const [locationSourceNote, setLocationSourceNote] = useState<string | null>(null);
  const [searchInput, setSearchInput] = useState('');
  const [locationError, setLocationError] = useState<string | null>(null);
  const [permissionBlockedHelp, setPermissionBlockedHelp] = useState(false);

  const searchInputRef = useRef<HTMLInputElement>(null);
  const watchIdRef = useRef<number | null>(null);
  const mountedRef = useRef(true);

  const [searchHistory, setSearchHistory] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed)
        ? parsed
            .filter((x): x is string => typeof x === 'string' && x.trim().length > 0)
            .slice(0, MAX_HISTORY)
        : [];
    } catch {
      return [];
    }
  });

  const stopGpsWatch = useCallback(() => {
    if (watchIdRef.current !== null && navigator.geolocation) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      stopGpsWatch();
    };
  }, [stopGpsWatch]);

  const saveHistory = (items: string[]) => {
    setSearchHistory(items);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch {
      // Ignore storage errors
    }
  };

  const addSearchToHistory = (query: string) => {
    const trimmed = query.trim();
    if (!trimmed) return;
    const filtered = searchHistory.filter(
      (item) => item.toLowerCase() !== trimmed.toLowerCase()
    );
    const next = [trimmed, ...filtered].slice(0, MAX_HISTORY);
    saveHistory(next);
  };

  const removeHistoryItem = (itemToRemove: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const next = searchHistory.filter((item) => item !== itemToRemove);
    saveHistory(next);
  };

  const clearAllHistory = () => {
    saveHistory([]);
  };

  const reverseGeocodeCoords = useCallback(
    async (latitude: number, longitude: number, fallbackLabel: string) => {
      try {
        const idToken = await getIdToken();
        if (!idToken) return;
        const res = await fetch('/api/geocode', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${idToken}`,
          },
          body: JSON.stringify({ latitude, longitude }),
        });
        if (res.status === 429) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
          return;
        }
        if (!res.ok) return;
        const data = (await res.json()) as {
          results?: GeocodeSuggestion[];
          quotaExceeded?: boolean;
        };
        if (data.quotaExceeded) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
          return;
        }
        const first = data.results?.[0];
        if (!mountedRef.current || !first) return;
        setSelectedPlaceName(first.name || fallbackLabel);
        setSelectedPlaceAddress(first.address || `${latitude.toFixed(5)}, ${longitude.toFixed(5)}`);
      } catch {
        // Keep coordinate fallback smoothly
      }
    },
    [getIdToken]
  );

  const forwardGeocodePlace = useCallback(
    async (query: string): Promise<GeocodeSuggestion | null> => {
      try {
        const idToken = await getIdToken();
        if (!idToken) return null;
        const res = await fetch('/api/geocode', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${idToken}`,
          },
          body: JSON.stringify({ query }),
        });
        if (res.status === 429) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
          return null;
        }
        if (!res.ok) return null;
        const data = (await res.json()) as {
          results?: GeocodeSuggestion[];
          quotaExceeded?: boolean;
        };
        if (data.quotaExceeded) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
          return null;
        }
        return data.results?.[0] || null;
      } catch {
        return null;
      }
    },
    [getIdToken]
  );

  const detectViaGoogleGeolocationApi = useCallback(
    async (silent = false): Promise<boolean> => {
      try {
        const idToken = await getIdToken();
        if (!idToken) return false;
        const res = await fetch('/api/geolocation', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${idToken}`,
          },
          body: JSON.stringify({}),
        });
        if (res.status === 429) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
          return false;
        }
        if (!res.ok) return false;
        const data = (await res.json()) as {
          latitude?: number;
          longitude?: number;
          accuracy?: number;
          quotaExceeded?: boolean;
        };
        if (data.quotaExceeded) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
          return false;
        }
        if (
          typeof data.latitude !== 'number' ||
          typeof data.longitude !== 'number' ||
          !mountedRef.current
        ) {
          return false;
        }

        const lat = data.latitude;
        const lng = data.longitude;
        setGpsCoords({ latitude: lat, longitude: lng });
        setCameraCenter({ lat, lng });
        setCameraZoom(14);
        setSelectedPlaceName('Approximate Current Area');
        setSelectedPlaceAddress(`Network Coordinates: ${lat.toFixed(5)}, ${lng.toFixed(5)}`);
        setLocationSourceNote(
          silent
            ? 'Approximate area detected via Google Geolocation API. Tap anywhere on the map to adjust your pin, or click Current GPS for exact device GPS.'
            : 'Using approximate network location via Google Geolocation API. Tap on the map to fine-tune your exact pin.'
        );
        void reverseGeocodeCoords(lat, lng, 'Approximate Current Area');
        return true;
      } catch {
        return false;
      }
    },
    [getIdToken, reverseGeocodeCoords]
  );

  const startLiveWatch = useCallback(() => {
    if (!navigator.geolocation) return;
    stopGpsWatch();
    watchIdRef.current = navigator.geolocation.watchPosition(
      (pos) => {
        if (!mountedRef.current) return;
        const { latitude, longitude } = pos.coords;
        setGpsCoords({ latitude, longitude });
        setCameraCenter({ lat: latitude, lng: longitude });
      },
      () => {
        // Non-fatal once initial fix succeeded
      },
      { enableHighAccuracy: false, maximumAge: 15000, timeout: 10000 }
    );
  }, [stopGpsWatch]);

  const detectGps = useCallback(
    async (fromAutoMount = false) => {
      if (!navigator.geolocation) {
        setIsDetectingGps(true);
        const ok = await detectViaGoogleGeolocationApi(fromAutoMount);
        if (!mountedRef.current) return;
        setIsDetectingGps(false);
        if (!ok) {
          setLocationError(
            'Your browser does not support GPS geolocation. Search a place above or tap on the map to drop a pin.'
          );
        }
        return;
      }

      setIsDetectingGps(true);
      setLocationError(null);
      if (!fromAutoMount) {
        setPermissionBlockedHelp(false);
      }

      const handleSuccess = (pos: GeolocationPosition) => {
        if (!mountedRef.current) return;
        setIsDetectingGps(false);
        setLocationError(null);
        setPermissionBlockedHelp(false);
        const { latitude, longitude } = pos.coords;
        setGpsCoords({ latitude, longitude });
        setCameraCenter({ lat: latitude, lng: longitude });
        setCameraZoom(16);
        setSelectedPlaceName('My Current Location');
        setSelectedPlaceAddress(`GPS Coordinates: ${latitude.toFixed(5)}, ${longitude.toFixed(5)}`);
        setLocationSourceNote('Exact device GPS active. Tap map or drag pin anytime to adjust.');
        void reverseGeocodeCoords(latitude, longitude, 'My Current Location');
        startLiveWatch();
      };

      const handleFinalError = async (err: GeolocationPositionError) => {
        if (!mountedRef.current) return;
        const denied = err.code === 1;
        // Automatically attempt Google Geolocation API network position so the user never gets stuck
        const apiRecovered = await detectViaGoogleGeolocationApi(false);
        if (!mountedRef.current) return;
        setIsDetectingGps(false);

        if (denied) {
          setPermissionBlockedHelp(true);
          setLocationError(
            apiRecovered
              ? 'Browser GPS permission is blocked here, so approximate network location was loaded instead. Allow Location in your browser site settings (or tap anywhere on the map to adjust the pin).'
              : 'Browser GPS permission is blocked in this browser/iframe. Allow Location access for this site in your browser bar, search a place above, or tap directly on the Google Map.'
          );
        } else {
          setPermissionBlockedHelp(false);
          setLocationError(
            apiRecovered
              ? 'Live device GPS timed out indoors, so approximate network location was loaded instead. You can tap anywhere on the map to place your exact pin.'
              : 'Unable to lock GPS signal right now. Please search a place above or click anywhere on the map to place a pin.'
          );
        }
      };

      navigator.geolocation.getCurrentPosition(
        handleSuccess,
        (err) => {
          if (err.code === 1) {
            void handleFinalError(err);
            return;
          }
          navigator.geolocation.getCurrentPosition(
            handleSuccess,
            (err2) => {
              void handleFinalError(err2);
            },
            { enableHighAccuracy: false, timeout: 8000, maximumAge: 60000 }
          );
        },
        { enableHighAccuracy: true, timeout: 6000, maximumAge: 15000 }
      );
    },
    [detectViaGoogleGeolocationApi, reverseGeocodeCoords, startLiveWatch]
  );

  // On mount: silently use browser GPS if already granted, otherwise preload approximate network location cleanly via Google Geolocation API without showing any blocking popup
  useEffect(() => {
    let active = true;
    const init = async () => {
      if (navigator.geolocation && navigator.permissions?.query) {
        try {
          const status = await navigator.permissions.query({
            name: 'geolocation' as PermissionName,
          });
          if (!active) return;
          if (status.state === 'granted') {
            void detectGps(true);
            return;
          }
        } catch {
          // Ignore permissions query fallback
        }
      }
      if (active) {
        void detectViaGoogleGeolocationApi(true);
      }
    };
    void init();
    return () => {
      active = false;
    };
  }, [detectGps, detectViaGoogleGeolocationApi]);

  const applyResolvedPlace = async (rawQuery: string) => {
    const query = rawQuery.trim();
    if (!query) return;

    stopGpsWatch();
    setLocationError(null);
    setPermissionBlockedHelp(false);
    setIsSearchingPlace(true);
    addSearchToHistory(query);

    const match = await forwardGeocodePlace(query);
    if (!mountedRef.current) return;
    setIsSearchingPlace(false);

    if (match) {
      setGpsCoords({ latitude: match.latitude, longitude: match.longitude });
      setCameraCenter({ lat: match.latitude, lng: match.longitude });
      setCameraZoom(15);
      setSelectedPlaceName(query);
      setSelectedPlaceAddress(match.address || query);
      setLocationSourceNote('Pinned from Google Geocoding. Drag pin or tap map to refine.');
    } else {
      setGpsCoords(null);
      setSelectedPlaceName(query);
      setSelectedPlaceAddress(query);
      setLocationSourceNote(null);
    }
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void applyResolvedPlace(searchInput);
  };

  const handleSelectHistoryPlace = (place: string) => {
    setSearchInput(place);
    void applyResolvedPlace(place);
  };

  const handlePickCoordinate = (lat: number, lng: number) => {
    stopGpsWatch();
    setLocationError(null);
    setPermissionBlockedHelp(false);
    setGpsCoords({ latitude: lat, longitude: lng });
    setCameraCenter({ lat, lng });
    setSelectedPlaceName('Pinned Location');
    setSelectedPlaceAddress(`Coordinates: ${lat.toFixed(5)}, ${lng.toFixed(5)}`);
    setLocationSourceNote('Custom pin placed on Google Map.');
    void reverseGeocodeCoords(lat, lng, 'Pinned Location');
  };

  const hasValidSelection = Boolean(gpsCoords || selectedPlaceName.trim());

  const handleConfirmLocation = () => {
    if (!hasValidSelection) return;
    stopGpsWatch();
    const name = selectedPlaceName.trim() || 'Shared Location';
    const address = selectedPlaceAddress.trim() || name;
    const coords = gpsCoords || { latitude: 0, longitude: 0 };
    const query =
      coords.latitude !== 0 || coords.longitude !== 0
        ? `${coords.latitude},${coords.longitude}`
        : encodeURIComponent(name + ' ' + address);
    const googleMapsUrl = `https://www.google.com/maps?q=${query}`;

    if (
      name &&
      name !== 'My Current Location' &&
      name !== 'Approximate Current Area' &&
      name !== 'Pinned Location'
    ) {
      addSearchToHistory(name);
    }

    onConfirm({
      latitude: coords.latitude,
      longitude: coords.longitude,
      name,
      address,
      googleMapsUrl,
    });
  };

  const fallbackEmbedSrc = gpsCoords
    ? `https://maps.google.com/maps?q=${gpsCoords.latitude},${gpsCoords.longitude}&z=16&output=embed`
    : selectedPlaceName.trim()
      ? `https://maps.google.com/maps?q=${encodeURIComponent(
          selectedPlaceName +
            (selectedPlaceAddress && selectedPlaceAddress !== selectedPlaceName
              ? ' ' + selectedPlaceAddress
              : '')
        )}&z=15&output=embed`
      : null;

  const runningInIframe = isIframeContext();

  return (
    <div className="relative z-10 flex-1 min-w-0 h-full flex flex-col bg-[#F3EEFC]/95 dark:bg-[#1C1033]/95 backdrop-blur-sm overflow-y-auto p-4 sm:p-8">
      <div className="max-w-4xl mx-auto w-full space-y-5">
        {/* Full-Page Header */}
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onBackToChat}
              aria-label="Back to chat"
              className="p-2.5 rounded-2xl bg-white/80 dark:bg-[#2B1B4E] text-[#130728] dark:text-white hover:bg-white dark:hover:bg-[#34225B] transition-colors shadow-xs cursor-pointer"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div>
              <h1 className="text-2xl sm:text-3xl font-extrabold font-sans text-[#130728] dark:text-white tracking-tight flex items-center gap-2.5">
                <MapPin className="w-7 h-7 text-red-500 shrink-0" />
                <span>Google Map</span>
              </h1>
              <p className="text-xs sm:text-sm font-medium text-[#3B1E6D] dark:text-purple-200">
                Search, tap anywhere on Google Map, or detect GPS &amp; confirm
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={!hasValidSelection}
            onClick={handleConfirmLocation}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs sm:text-sm font-bold bg-purple-700 hover:bg-purple-800 dark:bg-purple-500 dark:hover:bg-purple-400 text-white disabled:opacity-45 disabled:cursor-not-allowed transition-all shadow-md cursor-pointer shrink-0"
          >
            <Check className="w-4 h-4" />
            <span>Confirm Location</span>
          </button>
        </div>

        {/* Search Bar + Current GPS Button + All Clear directly beneath Current GPS on right */}
        <div className="space-y-2.5">
          <div className="flex flex-col sm:flex-row gap-2.5 items-stretch sm:items-start">
            <form onSubmit={handleSearchSubmit} className="relative flex-1 flex items-center">
              <Search className="w-4 h-4 absolute left-3.5 text-purple-600 dark:text-purple-400" />
              <input
                ref={searchInputRef}
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search place, city, landmark or address on Google Map…"
                className="w-full pl-10 pr-24 py-3 rounded-2xl border border-purple-400/40 dark:border-purple-300/20 bg-white/85 dark:bg-[#231542] text-sm font-medium text-[#130728] dark:text-white outline-none focus:ring-2 focus:ring-purple-500/50 shadow-xs"
              />
              <button
                type="submit"
                disabled={isSearchingPlace || !searchInput.trim()}
                className="absolute right-2 px-3 py-1.5 rounded-xl text-xs font-bold bg-purple-700 hover:bg-purple-800 dark:bg-purple-500 text-white disabled:opacity-50 cursor-pointer transition-colors"
              >
                {isSearchingPlace ? 'Finding…' : 'Search'}
              </button>
            </form>

            <div className="flex flex-col items-end gap-1 shrink-0">
              <button
                type="button"
                disabled={isDetectingGps}
                onClick={() => void detectGps(false)}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-3 rounded-2xl text-xs sm:text-sm font-semibold border border-purple-400/35 dark:border-purple-300/20 bg-white/80 dark:bg-[#2B1B4E] text-[#130728] dark:text-white hover:bg-white dark:hover:bg-[#34225B] transition-colors shadow-xs cursor-pointer disabled:opacity-50"
              >
                {isDetectingGps ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin text-purple-600 dark:text-purple-300" />
                    <span>Locating…</span>
                  </>
                ) : (
                  <>
                    <Navigation className="w-4 h-4 text-purple-700 dark:text-purple-300" />
                    <span>Current GPS</span>
                  </>
                )}
              </button>

              {searchHistory.length > 0 && (
                <button
                  type="button"
                  onClick={clearAllHistory}
                  className="text-xs font-semibold text-purple-800 dark:text-purple-200 hover:text-red-600 dark:hover:text-red-400 transition-colors cursor-pointer px-1 pt-0.5"
                >
                  All Clear
                </button>
              )}
            </div>
          </div>

          {locationError && (
            <div className="text-xs text-amber-900 dark:text-amber-100 bg-amber-500/12 p-3.5 rounded-2xl border border-amber-500/30 space-y-2">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-start gap-2 min-w-0">
                  <AlertCircle className="w-4 h-4 shrink-0 text-amber-600 dark:text-amber-300 mt-0.5" />
                  <span>{locationError}</span>
                </div>
                <button
                  type="button"
                  onClick={() => void detectGps(false)}
                  className="text-xs font-bold underline shrink-0 cursor-pointer"
                >
                  Try GPS Again
                </button>
              </div>
              {permissionBlockedHelp && (
                <div className="pl-6 text-[11px] text-amber-900/90 dark:text-amber-100/85 space-y-1">
                  <div>
                    1. Click the lock / site-settings icon in your browser address bar and set{' '}
                    <strong>Location</strong> to <strong>Allow</strong>.
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span>
                      2. {runningInIframe ? 'Preview frames sometimes block browser GPS—' : 'Or '}
                      tap directly anywhere on the map below to place your pin accurately.
                    </span>
                    {runningInIframe && (
                      <a
                        href={window.location.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-bold underline text-purple-800 dark:text-purple-200"
                      >
                        <span>Open in New Tab</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {!locationError && locationSourceNote && (
            <div className="flex items-center gap-1.5 text-[11px] font-medium text-purple-800 dark:text-purple-200 px-1">
              <Sparkles className="w-3.5 h-3.5 text-purple-700 dark:text-purple-300 shrink-0" />
              <span>{locationSourceNote}</span>
            </div>
          )}

          {/* Recent Search History: Plain text names (no boxes/pills), max 7, each with small circle cross button */}
          {searchHistory.length > 0 && (
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-0.5 px-1">
              {searchHistory.map((item) => {
                const isSelected = selectedPlaceName.toLowerCase() === item.toLowerCase();
                return (
                  <div key={item} className="inline-flex items-center gap-1.5 text-sm">
                    <button
                      type="button"
                      onClick={() => handleSelectHistoryPlace(item)}
                      className={`truncate max-w-[200px] cursor-pointer transition-colors bg-transparent border-0 p-0 text-left ${
                        isSelected
                          ? 'font-bold text-purple-700 dark:text-purple-300 underline underline-offset-4'
                          : 'font-medium text-[#210F3F] dark:text-purple-100 hover:text-purple-700 dark:hover:text-purple-300'
                      }`}
                    >
                      {item}
                    </button>
                    <button
                      type="button"
                      onClick={(e) => removeHistoryItem(item, e)}
                      title={`Remove ${item}`}
                      aria-label={`Remove ${item}`}
                      className="w-4 h-4 rounded-full border border-purple-500/40 dark:border-purple-300/35 flex items-center justify-center text-purple-800 dark:text-purple-200 hover:bg-red-500 hover:border-red-500 hover:text-white transition-colors cursor-pointer shrink-0"
                    >
                      <X className="w-2.5 h-2.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Interactive Google Map View (explicit height enforced for CF2 compliance) */}
        <div
          className="w-full h-80 sm:h-96 rounded-3xl overflow-hidden border border-purple-400/35 dark:border-purple-300/20 bg-white/60 dark:bg-[#231542]/70 shadow-lg relative flex items-center justify-center"
          style={{ height: 384 }}
        >
          {GOOGLE_MAPS_API_KEY ? (
            <APIProvider
              apiKey={GOOGLE_MAPS_API_KEY}
              language="en"
            >
              <GoogleMap
                mapId="DEMO_MAP_ID"
                internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
                center={cameraCenter}
                zoom={cameraZoom}
                gestureHandling="greedy"
                onCameraChanged={(ev) => {
                  if (ev.detail.center) {
                    setCameraCenter(ev.detail.center);
                  }
                  if (typeof ev.detail.zoom === 'number') {
                    setCameraZoom(ev.detail.zoom);
                  }
                }}
                onClick={(ev) => {
                  const latLng = ev.detail.latLng;
                  if (latLng) {
                    handlePickCoordinate(latLng.lat, latLng.lng);
                  }
                }}
                style={{ width: '100%', height: '100%' }}
              >
                {gpsCoords && (
                  <AdvancedMarker
                    position={{ lat: gpsCoords.latitude, lng: gpsCoords.longitude }}
                    draggable={true}
                    onDragEnd={(e) => {
                      const pos = e.latLng;
                      if (pos) {
                        handlePickCoordinate(pos.lat(), pos.lng());
                      }
                    }}
                  >
                    <Pin background="#DC2626" borderColor="#991B1B" glyphColor="#FFFFFF" />
                  </AdvancedMarker>
                )}
              </GoogleMap>
            </APIProvider>
          ) : fallbackEmbedSrc ? (
            <iframe
              key={fallbackEmbedSrc}
              title="Google Map Live Location"
              width="100%"
              height="100%"
              loading="lazy"
              src={fallbackEmbedSrc}
              className="border-0 w-full h-full"
            />
          ) : (
            <div className="flex flex-col items-center gap-3 text-center px-6 max-w-sm">
              <div className="w-12 h-12 rounded-2xl bg-red-500/15 text-red-600 dark:text-red-400 flex items-center justify-center">
                <MapPin className="w-6 h-6" />
              </div>
              <div className="space-y-1">
                <p className="text-sm font-bold text-[#130728] dark:text-white">
                  Choose a Location
                </p>
                <p className="text-xs text-[#442874] dark:text-purple-200/80">
                  Click &ldquo;Current GPS&rdquo; or search any place above to load Google Map.
                </p>
              </div>
              <button
                type="button"
                onClick={() => void detectGps(false)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-purple-700 hover:bg-purple-800 text-white cursor-pointer transition-colors"
              >
                <Navigation className="w-3.5 h-3.5" />
                <span>Use My Current Location</span>
              </button>
            </div>
          )}
        </div>

        {/* Selected Location Summary Strip */}
        <div className="p-4 rounded-3xl border border-purple-400/35 dark:border-purple-300/20 bg-white/75 dark:bg-[#231542]/80 backdrop-blur-md flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="min-w-0 space-y-0.5">
            <div className="text-xs font-semibold uppercase tracking-wider text-purple-700 dark:text-purple-300">
              Selected Location
            </div>
            <div className="text-sm sm:text-base font-bold text-[#130728] dark:text-white truncate">
              {selectedPlaceName ||
                (isDetectingGps ? 'Locating your current position…' : 'Tap on the map or search above')}
            </div>
            <div className="text-xs text-[#442874] dark:text-purple-200/80 truncate">
              {selectedPlaceAddress || 'Search a place, click the map to drop a pin, or use Current GPS'}
            </div>
          </div>

          <div className="flex items-center gap-2 self-end sm:self-center shrink-0">
            <button
              type="button"
              onClick={onBackToChat}
              className="px-4 py-2.5 rounded-2xl text-xs sm:text-sm font-semibold text-[#210F3F] dark:text-purple-200 hover:bg-purple-300/30 transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={!hasValidSelection}
              onClick={handleConfirmLocation}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl text-xs sm:text-sm font-bold bg-purple-700 hover:bg-purple-800 dark:bg-purple-500 dark:hover:bg-purple-400 text-white disabled:opacity-45 disabled:cursor-not-allowed transition-all shadow-md cursor-pointer"
            >
              <Check className="w-4 h-4" />
              <span>Confirm Location</span>
            </button>
          </div>
        </div>

        <PoweredByEcoFooter className="pt-2" />
      </div>
    </div>
  );
};

interface LocationViewerPageProps {
  location: LocationMetadata;
  onBackToChat: () => void;
}

export const LocationViewerPage: React.FC<LocationViewerPageProps> = ({
  location,
  onBackToChat,
}) => {
  const hasCoords = location.latitude !== 0 || location.longitude !== 0;
  const mapsQuery = hasCoords
    ? `${location.latitude},${location.longitude}`
    : encodeURIComponent(location.address || location.name || 'Location');

  return (
    <div className="relative z-10 flex-1 min-w-0 h-full flex flex-col bg-[#F3EEFC]/95 dark:bg-[#1C1033]/95 backdrop-blur-sm overflow-y-auto p-4 sm:p-8">
      <div className="max-w-4xl mx-auto w-full flex-1 flex flex-col gap-5">
        <div className="flex items-center justify-between gap-3 pb-3 border-b border-purple-400/20 dark:border-purple-300/15">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onBackToChat}
              aria-label="Back to chat"
              className="p-2.5 rounded-2xl bg-white/80 dark:bg-[#2B1B4E] text-[#130728] dark:text-white hover:bg-white dark:hover:bg-[#34225B] transition-colors shadow-xs cursor-pointer shrink-0"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h1 className="text-xl sm:text-2xl font-extrabold font-sans text-[#130728] dark:text-white tracking-tight flex items-center gap-2">
                <MapPin className="w-6 h-6 text-red-500 shrink-0" />
                <span className="truncate">{location.name || 'Google Maps Location'}</span>
              </h1>
              {location.address && (
                <p className="text-xs sm:text-sm font-medium text-[#3B1E6D] dark:text-purple-200 truncate">
                  {location.address}
                </p>
              )}
            </div>
          </div>

          <a
            href={location.googleMapsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-purple-700 hover:bg-purple-800 text-white shrink-0 transition-colors"
          >
            <span>Open Maps</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>

        <div
          className="flex-1 min-h-[380px] w-full rounded-3xl overflow-hidden border border-purple-400/35 dark:border-purple-300/20 bg-white/60 dark:bg-[#231542]/70 shadow-lg"
          style={{ height: 420 }}
        >
          {GOOGLE_MAPS_API_KEY && hasCoords ? (
            <APIProvider
              apiKey={GOOGLE_MAPS_API_KEY}
              language="en"
            >
              <GoogleMap
                mapId="DEMO_MAP_ID"
                internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
                defaultCenter={{ lat: location.latitude, lng: location.longitude }}
                defaultZoom={16}
                gestureHandling="greedy"
                style={{ width: '100%', height: '100%' }}
              >
                <AdvancedMarker position={{ lat: location.latitude, lng: location.longitude }}>
                  <Pin background="#DC2626" borderColor="#991B1B" glyphColor="#FFFFFF" />
                </AdvancedMarker>
              </GoogleMap>
            </APIProvider>
          ) : (
            <iframe
              title="Shared Google Maps Location"
              width="100%"
              height="100%"
              loading="lazy"
              src={`https://maps.google.com/maps?q=${mapsQuery}&z=16&output=embed`}
              className="border-0 w-full h-full min-h-[380px]"
            />
          )}
        </div>

        <PoweredByEcoFooter className="pt-1" />
      </div>
    </div>
  );
};
