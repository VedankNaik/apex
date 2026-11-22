import { MAX_RIDE_REPORT_LENGTH } from '@apex/contracts';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';

export interface RideReportFieldProps {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
}

/** The text of a Ride report: what the road was like, up to the length limit. */
export function RideReportField({ id, label, value, onChange }: RideReportFieldProps) {
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Textarea
        id={id}
        value={value}
        maxLength={MAX_RIDE_REPORT_LENGTH}
        placeholder="Road works, landslides, surface, closures…"
        aria-describedby={`${id}-count`}
        onChange={(event) => onChange(event.target.value)}
      />
      <p id={`${id}-count`} className="self-end text-xs text-muted-foreground tabular-nums">
        {value.length}/{MAX_RIDE_REPORT_LENGTH}
      </p>
    </div>
  );
}
