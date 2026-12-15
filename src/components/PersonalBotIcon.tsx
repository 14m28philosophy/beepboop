import React from 'react';

interface PersonalBotIconProps {
  className?: string;
  size?: number;
}

/**
 * Premium quality AI Robot Bot icon for BeepBoop Personal AI Assistant.
 * Features a sleek cybernetic robot face with antenna beacon, ear comms,
 * high-tech visor with glowing eyes, and friendly tech smile.
 */
export const PersonalBotIcon: React.FC<PersonalBotIconProps> = ({
  className = 'w-5 h-5',
  size,
}) => {
  const style = size ? { width: size, height: size } : undefined;
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      style={style}
      aria-hidden="true"
    >
      {/* Top Antenna & Signal Beacon */}
      <path d="M12 6.5V2.5" />
      <circle cx="12" cy="2.5" r="1.5" fill="currentColor" />

      {/* Main Robotic Head Frame */}
      <rect
        x="4"
        y="6.5"
        width="16"
        height="13"
        rx="4"
        fill="currentColor"
        fillOpacity="0.2"
      />

      {/* Cyber Ear Communicator Pods */}
      <path
        d="M2 10.5C2 9.7 2.7 9 3.5 9H4V16H3.5C2.7 16 2 15.3 2 14.5V10.5Z"
        fill="currentColor"
      />
      <path
        d="M22 10.5C22 9.7 21.3 9 20.5 9H20V16H20.5C21.3 16 22 15.3 22 14.5V10.5Z"
        fill="currentColor"
      />

      {/* High-Tech Visor Screen */}
      <rect
        x="6.75"
        y="9.5"
        width="10.5"
        height="4.5"
        rx="2"
        fill="currentColor"
        fillOpacity="0.3"
        strokeWidth="1.2"
      />

      {/* Glowing Intelligent Robot Eyes */}
      <circle cx="9.5" cy="11.75" r="1.1" fill="currentColor" stroke="none" />
      <circle cx="14.5" cy="11.75" r="1.1" fill="currentColor" stroke="none" />

      {/* Friendly Tech Smile */}
      <path
        d="M10 16.2C10.6 16.7 11.3 17 12 17C12.7 17 13.4 16.7 14 16.2"
        strokeWidth="1.75"
      />
    </svg>
  );
};
