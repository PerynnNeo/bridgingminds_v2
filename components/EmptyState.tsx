import type { LucideIcon } from "lucide-react";

export default function EmptyState({ icon: Icon, title, body }: { icon: LucideIcon; title: string; body: string }) {
  return (
    <div className="empty-state">
      <span className="empty-icon">
        <Icon size={22} />
      </span>
      <strong>{title}</strong>
      <p className="subtitle" style={{ margin: 0 }}>{body}</p>
    </div>
  );
}
