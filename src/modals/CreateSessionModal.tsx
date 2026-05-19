import { SessionForm } from "./SessionForm";

export function CreateSessionModal(props: {
  visible: boolean;
  date: string;
  onCancel: () => void;
  onSave: (payload: { punchIn: string; punchOut: string | null; breaks: Array<{ break_in: string; break_out: string | null }>; makeActive?: boolean }) => void;
}) {
  return (
    <SessionForm
      visible={props.visible}
      title="Create Manual Session"
      mode="create"
      date={props.date}
      onCancel={props.onCancel}
      onSave={props.onSave}
    />
  );
}
