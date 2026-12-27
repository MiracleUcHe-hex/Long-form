import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export const AdminSearch = ({ label, value }: { label: string; value: string }) => (
  <form className="mb-4 flex max-w-md gap-2" role="search">
    <Input name="q" type="search" aria-label={label} placeholder={label} defaultValue={value} />
    <Button type="submit" variant="outline" className="sm:h-10">Search</Button>
  </form>
);

/** Reduces a search term to characters that are safe inside a PostgREST filter. */
export const searchTerm = (q: string | string[] | undefined) => (typeof q === "string" ? q.replace(/[^\p{L}\p{N}@.\- ]/gu, "").trim().slice(0, 80) : "");
