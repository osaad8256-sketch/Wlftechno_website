export default function FireIcon({ className = "w-6 h-6", primaryColor = "#ff4d00" }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      className={`${className} fire-icon`}
      xmlns="http://www.w3.org/2000/svg"
      style={{ color: primaryColor }}
    >
      {/* Outer flame glow */}
      <path
        d="M12 1.5C12 1.5 5.5 6.5 5.5 12C5.5 15.5 8 18.5 12 18.5C16 18.5 18.5 15.5 18.5 12C18.5 8 16 4.5 12 1.5Z"
        fill="currentColor"
        opacity="0.15"
        className="flame-glow"
      />
      
      {/* Main flame body */}
      <path
        d="M12 2.5C12 2.5 6.5 7 6.5 11.5C6.5 14.5 9 17 12 17C15 17 17.5 14.5 17.5 11.5C17.5 8 15.5 5 12 2.5Z"
        fill="currentColor"
        className="flame"
      />
      
      {/* Middle flame layer */}
      <path
        d="M12 6C12 6 8.5 9 8.5 12C8.5 14 10 15.5 12 15.5C14 15.5 15.5 14 15.5 12C15.5 10 13.5 7.5 12 6Z"
        fill="currentColor"
        opacity="0.7"
        className="flame-middle"
      />
      
      {/* Inner flame core */}
      <path
        d="M12 9C12 9 10 10.5 10 12.5C10 13.5 11 14.5 12 14.5C13 14.5 14 13.5 14 12.5C14 11 13 9.5 12 9Z"
        fill="#FFE066"
        opacity="0.9"
        className="flame-inner"
      />
      
      {/* Sparkles */}
      <circle cx="8" cy="8" r="0.8" fill="#FFE066" className="sparkle sparkle-1" />
      <circle cx="16" cy="10" r="0.6" fill="#FFE066" className="sparkle sparkle-2" />
      <circle cx="7" cy="14" r="0.5" fill="#FFE066" className="sparkle sparkle-3" />
    </svg>
  );
}