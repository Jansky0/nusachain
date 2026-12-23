function BaseIcon({ className = "w-4 h-4", children }) {
  return (
    <svg
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}

export function AnchorIcon({ className }) {
  return (
    <BaseIcon className={className}>
      <circle cx="12" cy="5" r="2.2" />
      <path d="M12 7.2V21" />
      <path d="M5 13H2a10 10 0 0 0 20 0h-3" />
      <path d="M8.5 10.5h7" />
    </BaseIcon>
  );
}

export function LayoutGridIcon({ className }) {
  return (
    <BaseIcon className={className}>
      <rect x="3" y="3" width="7" height="7" rx="1.5" />
      <rect x="14" y="3" width="7" height="7" rx="1.5" />
      <rect x="3" y="14" width="7" height="7" rx="1.5" />
      <rect x="14" y="14" width="7" height="7" rx="1.5" />
    </BaseIcon>
  );
}

export function ShipIcon({ className }) {
  return (
    <BaseIcon className={className}>
      <path d="M2 20c.8.6 1.8 1 2.8 1 1.7 0 2.5-1 4.2-1s2.5 1 4.2 1 2.5-1 4.2-1c1 0 2 .4 2.8 1" />
      <path d="M4 16l1.4-5.5A2 2 0 0 1 7.3 9h9.4a2 2 0 0 1 1.9 1.5L20 16" />
      <path d="M9 9V5.5A1.5 1.5 0 0 1 10.5 4h3A1.5 1.5 0 0 1 15 5.5V9" />
      <path d="M12 9v3" />
    </BaseIcon>
  );
}

export function WarehouseIcon({ className }) {
  return (
    <BaseIcon className={className}>
      <path d="M3 20V8.5L12 4l9 4.5V20" />
      <path d="M7 20v-7h10v7" />
      <path d="M7 16.5h10" />
      <path d="M10.5 10h3" />
    </BaseIcon>
  );
}

export function InboxAlertIcon({ className }) {
  return (
    <BaseIcon className={className}>
      <path d="M4 13l2.2-6.6A2 2 0 0 1 8.1 5h7.8a2 2 0 0 1 1.9 1.4L20 13" />
      <path d="M4 13v5a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-5h-4.5a2 2 0 0 0-1.7.9l-.6 1a2 2 0 0 1-1.7.9h-1a2 2 0 0 1-1.7-.9l-.6-1a2 2 0 0 0-1.7-.9H4z" />
    </BaseIcon>
  );
}

export function TagIcon({ className }) {
  return (
    <BaseIcon className={className}>
      <path d="M20.6 13.4l-7.2 7.2a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8z" />
      <circle cx="8" cy="8" r="1.25" />
    </BaseIcon>
  );
}

export function UsersIcon({ className }) {
  return (
    <BaseIcon className={className}>
      <path d="M16 20v-1.5a3.5 3.5 0 0 0-3.5-3.5h-5A3.5 3.5 0 0 0 4 18.5V20" />
      <circle cx="10" cy="8.5" r="3.2" />
      <path d="M20 20v-1.2a3 3 0 0 0-2.2-2.9" />
      <path d="M15.8 5.5a3 3 0 0 1 0 5.8" />
    </BaseIcon>
  );
}

export function LogoutIcon({ className }) {
  return (
    <BaseIcon className={className}>
      <path d="M15 4H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h8" />
      <path d="M11 12h9" />
      <path d="M17 8.5L20.5 12 17 15.5" />
    </BaseIcon>
  );
}

export function TrendingUpIcon({ className }) {
  return (
    <BaseIcon className={className}>
      <path d="M3 17l6-6 4 4 8-8" />
      <path d="M15 7h6v6" />
    </BaseIcon>
  );
}

export function ShieldAlertIcon({ className }) {
  return (
    <BaseIcon className={className}>
      <path d="M12 3l8 3.5V12c0 4.8-3.4 8-8 9-4.6-1-8-4.2-8-9V6.5L12 3z" />
      <path d="M12 8.5v4" />
      <path d="M12 15.8h.01" />
    </BaseIcon>
  );
}

export function SearchIcon({ className }) {
  return (
    <BaseIcon className={className}>
      <circle cx="11" cy="11" r="7" />
      <path d="M20 20l-3.8-3.8" />
    </BaseIcon>
  );
}

export function GlobeIcon({ className }) {
  return (
    <BaseIcon className={className}>
      <circle cx="12" cy="12" r="9" />
      <path d="M3.6 9h16.8M3.6 15h16.8" />
      <path d="M12 3a13.5 13.5 0 0 1 0 18M12 3a13.5 13.5 0 0 0 0 18" />
    </BaseIcon>
  );
}

export function PlusIcon({ className }) {
  return (
    <BaseIcon className={className}>
      <path d="M12 5v14M5 12h14" />
    </BaseIcon>
  );
}

export function RefreshIcon({ className }) {
  return (
    <BaseIcon className={className}>
      <path d="M20 11a8 8 0 1 0-2.3 5.7" />
      <path d="M20 5v6h-6" />
    </BaseIcon>
  );
}

export function MapPinIcon({ className }) {
  return (
    <BaseIcon className={className}>
      <path d="M12 21s6.5-5.7 6.5-11a6.5 6.5 0 1 0-13 0c0 5.3 6.5 11 6.5 11z" />
      <circle cx="12" cy="10" r="2.2" />
    </BaseIcon>
  );
}

export function FileTextIcon({ className }) {
  return (
    <BaseIcon className={className}>
      <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8l-5-5z" />
      <path d="M14 3v5h5" />
      <path d="M9 13h6M9 17h4" />
    </BaseIcon>
  );
}

export function PrinterIcon({ className }) {
  return (
    <BaseIcon className={className}>
      <path d="M7 8V4h10v4" />
      <path d="M5 17H4a1.5 1.5 0 0 1-1.5-1.5v-5A1.5 1.5 0 0 1 4 9h16a1.5 1.5 0 0 1 1.5 1.5v5A1.5 1.5 0 0 1 20 17h-1" />
      <rect x="7" y="14" width="10" height="6" rx="1" />
    </BaseIcon>
  );
}

export function ArrowLeftIcon({ className }) {
  return (
    <BaseIcon className={className}>
      <path d="M19 12H5" />
      <path d="M11 6l-6 6 6 6" />
    </BaseIcon>
  );
}

export function ExternalLinkIcon({ className }) {
  return (
    <BaseIcon className={className}>
      <path d="M14 5h5v5" />
      <path d="M10 14L19 5" />
      <path d="M18 14v4a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4" />
    </BaseIcon>
  );
}

export function CheckCircleIcon({ className }) {
  return (
    <BaseIcon className={className}>
      <circle cx="12" cy="12" r="9" />
      <path d="M8.5 12.2l2.3 2.3 4.7-4.8" />
    </BaseIcon>
  );
}

export function ClockIcon({ className }) {
  return (
    <BaseIcon className={className}>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7.5V12l3 2" />
    </BaseIcon>
  );
}

export function EditIcon({ className }) {
  return (
    <BaseIcon className={className}>
      <path d="M4 20h4l10.5-10.5a2.1 2.1 0 0 0-3-3L5 17v3z" />
      <path d="M13.5 6.5l4 4" />
    </BaseIcon>
  );
}

export function TrashIcon({ className }) {
  return (
    <BaseIcon className={className}>
      <path d="M4 7h16" />
      <path d="M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" />
      <path d="M6.5 7l1 12a1.5 1.5 0 0 0 1.5 1.4h6a1.5 1.5 0 0 0 1.5-1.4l1-12" />
    </BaseIcon>
  );
}

export function LayersIcon({ className }) {
  return (
    <BaseIcon className={className}>
      <path d="M12 3l9 4.5-9 4.5-9-4.5L12 3z" />
      <path d="M3 12l9 4.5 9-4.5" />
      <path d="M3 16.5L12 21l9-4.5" />
    </BaseIcon>
  );
}

export function LockIcon({ className }) {
  return (
    <BaseIcon className={className}>
      <rect x="5" y="11" width="14" height="9.5" rx="2" />
      <path d="M8.5 11V8a3.5 3.5 0 0 1 7 0v3" />
    </BaseIcon>
  );
}

export function UserCheckIcon({ className }) {
  return (
    <BaseIcon className={className}>
      <circle cx="9.5" cy="8.5" r="3.2" />
      <path d="M3.5 19.5v-1.2A3.8 3.8 0 0 1 7.3 14.5h4.4a3.8 3.8 0 0 1 3.8 3.8v1.2" />
      <path d="M16.5 11l1.8 1.8 3.2-3.5" />
    </BaseIcon>
  );
}

export function PanelLeftIcon({ className }) {
  return (
    <BaseIcon className={className}>
      <rect x="3" y="4" width="18" height="16" rx="2" />
      <path d="M9 4v16" />
    </BaseIcon>
  );
}

export function PanelLeftCloseIcon({ className }) {
  return (
    <BaseIcon className={className}>
      <rect x="3" y="4" width="18" height="16" rx="2" />
      <path d="M9 4v16" />
      <path d="M15.5 10l-2 2 2 2" />
    </BaseIcon>
  );
}

export function ChevronRightIcon({ className }) {
  return (
    <BaseIcon className={className}>
      <path d="M9.5 6.5L15 12l-5.5 5.5" />
    </BaseIcon>
  );
}

export function XIcon({ className }) {
  return (
    <BaseIcon className={className}>
      <path d="M6 6l12 12M18 6L6 18" />
    </BaseIcon>
  );
}
