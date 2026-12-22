import { SearchBox } from "../../shared/ui/SearchBox";

export function PipelineFilter({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  return (
    <SearchBox
      value={value}
      onChange={onChange}
      placeholder="Filter deals"
      label="Filter deals by name, organization or contact"
    />
  );
}
