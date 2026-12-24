import { chevronDownOutline } from "ionicons/icons";
import { IonIcon } from "@ionic/react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

export interface AppSelectOption {
  value: string;
  label: string;
}

interface AppSelectProps {
  value: string;
  options: AppSelectOption[];
  onValueChange: (value: string) => void;
  placeholder?: string;
  ariaLabel?: string;
}

interface MenuPosition {
  top: number;
  left: number;
  width: number;
  maxHeight: number;
}

export const AppSelect = ({ value, options, onValueChange, placeholder, ariaLabel }: AppSelectProps) => {
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState<MenuPosition | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const selectedOption = options.find((option) => option.value === value);

  useLayoutEffect(() => {
    if (!open || !triggerRef.current) return;
    const rect = triggerRef.current.getBoundingClientRect();
    const edge = 12;
    const gap = 6;
    const maxHeight = Math.min(320, Math.max(120, window.innerHeight - edge * 2));
    const below = window.innerHeight - rect.bottom - edge;
    const above = rect.top - edge;
    const showBelow = below >= Math.min(220, maxHeight) || below >= above;
    const available = Math.max(120, showBelow ? below : above);
    const width = Math.min(rect.width, window.innerWidth - edge * 2);
    const left = Math.max(edge, Math.min(rect.left, window.innerWidth - width - edge));
    const top = showBelow
      ? Math.min(rect.bottom + gap, window.innerHeight - Math.min(maxHeight, available) - edge)
      : Math.max(edge, rect.top - Math.min(maxHeight, available) - gap);
    setPosition({ top, left, width, maxHeight: Math.min(maxHeight, available) });
  }, [open, options.length]);

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (!triggerRef.current?.contains(target) && !menuRef.current?.contains(target)) setOpen(false);
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    const handleViewportChange = () => setOpen(false);
    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    window.addEventListener("resize", handleViewportChange);
    window.addEventListener("scroll", handleViewportChange, true);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("resize", handleViewportChange);
      window.removeEventListener("scroll", handleViewportChange, true);
    };
  }, [open]);

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        className={`app-select${open ? " app-select--open" : ""}`}
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((current) => !current)}
      >
        <span className={selectedOption ? "" : "app-select__placeholder"}>{selectedOption?.label ?? placeholder ?? "Select an option"}</span>
        <IonIcon icon={chevronDownOutline} aria-hidden="true" />
      </button>
      {open && position
        ? createPortal(
            <div
              ref={menuRef}
              className="app-select-menu"
              role="listbox"
              aria-label={ariaLabel}
              style={{ top: position.top, left: position.left, width: position.width, maxHeight: position.maxHeight }}
            >
              {options.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  role="option"
                  aria-selected={option.value === value}
                  className={`app-select-menu__option${option.value === value ? " app-select-menu__option--selected" : ""}`}
                  onClick={() => {
                    onValueChange(option.value);
                    setOpen(false);
                    triggerRef.current?.focus();
                  }}
                >
                  {option.label}
                </button>
              ))}
            </div>,
            document.body
          )
        : null}
    </>
  );
};
