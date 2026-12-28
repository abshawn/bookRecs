import React from 'react';

interface ToggleProps {
  on: boolean;
  onToggle: () => void;
  label?: string;
}

export const Toggle: React.FC<ToggleProps> = ({ on, onToggle, label }) => (
  <button
    type="button"
    role="switch"
    aria-checked={on}
    aria-label={label}
    className={`toggle ${on ? 'on' : ''}`}
    onClick={(e) => {
      e.stopPropagation();
      onToggle();
    }}
  >
    <span className="toggle-knob" />
  </button>
);
