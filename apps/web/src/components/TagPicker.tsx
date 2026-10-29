import type { TagCategory } from '@apex/contracts';
import { Toggle } from '@/components/ui/toggle';
import { tagRef } from '@/lib/routes-query';

export interface TagPickerProps {
  categories: TagCategory[];
  /** Picked tags as `category-slug/value-slug` refs. */
  selected: string[];
  onChange: (selected: string[]) => void;
  /** Slugs of the categories to flag as still needing a pick. */
  flagged?: string[];
}

/** Tag toggles grouped by category, for describing a route being uploaded. */
export function TagPicker({ categories, selected, onChange, flagged = [] }: TagPickerProps) {
  const toggle = (ref: string, on: boolean) =>
    onChange(on ? [...selected, ref] : selected.filter((s) => s !== ref));

  return (
    <div className="flex flex-col gap-5">
      {categories.map((category) => {
        const missing = flagged.includes(category.slug);
        return (
          <fieldset key={category.id} className="flex flex-col gap-2">
            <legend className="mb-2 text-xs font-medium tracking-wide text-muted-foreground uppercase">
              {category.name}
              {missing && (
                <span className="ml-2 normal-case text-destructive">Pick at least one</span>
              )}
            </legend>
            <div className="flex flex-wrap gap-1.5">
              {category.values.map((value) => {
                const ref = tagRef(category.slug, value.slug);
                return (
                  <Toggle
                    key={value.id}
                    variant="outline"
                    size="sm"
                    pressed={selected.includes(ref)}
                    onPressedChange={(on) => toggle(ref, on)}
                    className="data-[state=on]:bg-primary data-[state=on]:text-primary-foreground"
                  >
                    {value.label}
                  </Toggle>
                );
              })}
            </div>
          </fieldset>
        );
      })}
    </div>
  );
}
