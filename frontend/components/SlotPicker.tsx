"use client";

interface Slot {
  start: string;
  end: string;
}

function formatTime(iso: string) {
  return new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

export default function SlotPicker({
  slots,
  selected,
  onSelect,
}: {
  slots: Slot[];
  selected: string | null;
  onSelect: (start: string) => void;
}) {
  if (slots.length === 0) {
    return (
      <div
        style={{
          padding: "24px 16px",
          textAlign: "center",
          color: "var(--ink-soft)",
          fontSize: "0.9rem",
          borderLeft: "2px solid var(--line)",
        }}
      >
        No open slots this day. Try another date.
      </div>
    );
  }

  return (
    <div style={{ borderLeft: "2px solid var(--line)", paddingLeft: 16 }}>
      {slots.map((slot) => {
        const isSelected = selected === slot.start;
        return (
          <button
            key={slot.start}
            onClick={() => onSelect(slot.start)}
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              width: "100%",
              textAlign: "left",
              background: isSelected ? "var(--accent)" : "transparent",
              color: isSelected ? "#17130a" : "var(--ink)",
              border: "none",
              borderBottom: "1px solid var(--line)",
              padding: "10px 12px",
              position: "relative",
              marginLeft: -18,
              transition: "background 0.1s ease",
            }}
          >
            <span
              aria-hidden
              style={{
                position: "absolute",
                left: -18,
                width: 16,
                height: 1,
                background: "var(--line)",
                top: "50%",
              }}
            />
            <span className="mono" style={{ fontSize: "0.9rem", fontWeight: 500 }}>
              {formatTime(slot.start)}
            </span>
            <span
              className="mono"
              style={{ fontSize: "0.75rem", opacity: isSelected ? 0.85 : 0.5 }}
            >
              {isSelected ? "selected" : "open"}
            </span>
          </button>
        );
      })}
    </div>
  );
}
