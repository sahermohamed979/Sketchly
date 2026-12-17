import { Board } from "@/src/features/v1/screens/board-screen";
import { StylePanel } from "@/src/features/v1/components/style-panel";

export const metadata = { robots: { index: false } };

export default function BoardPage(): React.JSX.Element {
  return <><Board /><StylePanel /></>;
}
