import type { TagCategory } from '@apex/contracts';
import { TagPicker } from '@/components/TagPicker';
import { Button } from '@/components/ui/button';

export interface TagFilterProps {
  categories: TagCategory[];
  /** Selected tags as `category-slug/value-slug` refs. */
  selected: string[];
  onChange: (selected: string[]) => void;
}

/** Tag toggles grouped by category; a route must carry every selected tag to show. */
export function TagFilter({ categories, selected, onChange }: TagFilterProps) {
  return (
    <div className="flex flex-col gap-5">
      <TagPicker categories={categories} selected={selected} onChange={onChange} />
      {selected.length > 0 && (
        <Button variant="ghost" size="sm" className="self-start" onClick={() => onChange([])}>
          Clear filters
        </Button>
      )}
    </div>
  );
}
