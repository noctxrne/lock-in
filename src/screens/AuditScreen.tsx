import { Screen } from "@/components/Screen";
import { AuditRow } from "@/components/AuditRow";
import { useAppContext } from "@/context/AppContext";

export function AuditScreen() {
  const { state } = useAppContext();
  return (
    <Screen>
      {state.auditLogs.map((item) => (
        <AuditRow key={item.id} item={item} />
      ))}
    </Screen>
  );
}
