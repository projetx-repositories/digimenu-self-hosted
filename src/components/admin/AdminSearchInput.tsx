import { Search, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface AdminSearchInputProps {
  value: string;
  onValueChange: (value: string) => void;
  placeholder?: string;
  className?: string;
}

const AdminSearchInput = ({
  value,
  onValueChange,
  placeholder = "Rechercher...",
  className,
}: AdminSearchInputProps) => (
  <div className={cn("relative w-full sm:max-w-sm", className)}>
    <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
    <Input
      type="search"
      value={value}
      onChange={(event) => onValueChange(event.target.value)}
      placeholder={placeholder}
      className="h-10 bg-background pl-9 pr-10"
    />
    {value && (
      <Button
        type="button"
        variant="ghost"
        size="icon"
        onClick={() => onValueChange("")}
        className="absolute right-0.5 top-1/2 h-9 w-9 -translate-y-1/2 text-muted-foreground"
        aria-label="Effacer la recherche"
      >
        <X className="h-3.5 w-3.5" />
      </Button>
    )}
  </div>
);

export default AdminSearchInput;
