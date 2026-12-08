import { useEffect } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";

function SecurityDialog({
  title,
  description,
  icon: Icon,
  onClose,
  canClose = true,
  children,
}) {
  useEffect(() => {
    if (!canClose) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === "Escape") onClose();
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [canClose, onClose]);

  return createPortal(
    <div
      className="security-modal-backdrop"
      onMouseDown={(event) => {
        if (canClose && event.target === event.currentTarget) onClose();
      }}
    >
      <section
        className="security-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="security-modal-title"
        aria-describedby="security-modal-description"
      >
        <button
          type="button"
          className="security-modal-close"
          aria-label="Close"
          disabled={!canClose}
          onClick={onClose}
        >
          <X size={18} />
        </button>
        <header className="security-modal-heading">
          <span className="security-modal-icon"><Icon size={20} /></span>
          <div>
            <h2 id="security-modal-title">{title}</h2>
            <p id="security-modal-description">{description}</p>
          </div>
        </header>
        {children}
      </section>
    </div>,
    document.body
  );
}

export default SecurityDialog;
