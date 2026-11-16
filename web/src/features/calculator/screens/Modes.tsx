import { CategoryModal } from "../components/CategoryModal";
import type { Modes as ModesValue } from "../state";

interface Props {
  value: ModesValue;
  onSave: (modes: ModesValue) => void;
  onClose: () => void;
}

export function Modes({ value, onSave, onClose }: Props) {
  return <CategoryModal value={value} onSave={onSave} onClose={onClose} />;
}
