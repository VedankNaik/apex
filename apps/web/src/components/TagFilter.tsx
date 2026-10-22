import type { TagCategory } from '@apex/contracts';
import { Button } from '@/components/ui/button';
import { Toggle } from '@/components/ui/toggle';
import { tagRef } from '@/lib/routes-query';

export interface TagFilterProps {
  categories: TagCategory[];
  /** Selected tags as `category-slug/value-slug` refs. */
  selected: string[];
  onChange: (selected: string[]) => void;
}

/** Tag toggles grouped by category; a route must carry every selected tag to show. */
export function TagFilter({ categories, selected, onChange }: TagFilterProps) {
  const toggle = (ref: string, on: boolean) =>
    onChange(on ? [...selected, ref] : selected.filter((s) => s !== ref));

  return (
    <div className="flex flex-col gap-5">
      {categories.map((category) => (
        <section key={category.id} className="flex flex-col gap-2">
          <h3 className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
            {category.name}
          </h3>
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
        </section>
      ))}
      {selected.length > 0 && (
        <Button variant="ghost" size="sm" className="self-start" onClick={() => onChange([])}>
          Clear filters
        </Button>
      )}
    </div>
  );
}
