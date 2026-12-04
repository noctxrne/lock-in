import { SessionWithBreaks } from "@/types";
import { SessionForm } from "./SessionForm";

export function SessionEditModal(props: {
  visible: boolean;
  date: string;
  session: SessionWithBreaks | null;
  onCancel: () => void;
  onSave: (payload: { punchIn: string; punchOut: string | null; breaks: Array<{ id?: number; break_in: string; break_out: string | null }>; makeActive?: boolean }) => void;
  onDelete?: () => void;
  onSetPrimary?: () => void;
}) {
  return (
    <SessionForm
      visible={props.visible}
      title="Edit session"
      mode="edit"
      date={props.date}
      session={props.session}
      onCancel={props.onCancel}
      onSave={props.onSave}
      onDelete={props.onDelete}
      onSetPrimary={props.onSetPrimary}
    />
  );
}
