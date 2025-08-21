import { useState, useRef, KeyboardEvent } from 'react';
import { X } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Command, CommandGroup, CommandItem } from '@/components/ui/command';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { sanitizeCategoryName, isValidCategoryName, removeDuplicateCategories } from '@/lib/categoryUtils';
import { cn } from '@/lib/utils';
import { categoriesEqual } from '@/lib/categoryUtils';

interface TagInputProps {
  value: string[];
  onChange: (value: string[]) => void;
  suggestions?: string[];
  placeholder?: string;
  disabled?: boolean;
  maxTags?: number;
}

export function TagInput({
  value = [],
  onChange,
  suggestions = [],
  placeholder = 'Adicionar...',
  disabled = false,
  maxTags = 5,
}: TagInputProps) {
  const [open, setOpen] = useState(false);
  const [inputValue, setInputValue] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    const input = e.currentTarget;

    if (e.key === 'Enter' && input.value) {
      e.preventDefault();
      
      const sanitized = sanitizeCategoryName(inputValue);
      
      if (!sanitized) {
        setInputValue('');
        return;
      }
      
      if (!isValidCategoryName(sanitized)) {
        setInputValue('');
        return;
      }
      
      // Check for duplicates using normalized comparison
      const isDuplicate = value.some(existing => 
        sanitizeCategoryName(existing).toLowerCase() === sanitized.toLowerCase()
      );
      
      if (!isDuplicate) {
        const newValue = [...value, sanitized];
        onChange(newValue);
      }
      if (!value.includes(input.value)) {
        onChange([...value, input.value]);
        } else {
          // Visual feedback for max tags reached
          setInputValue('');
        }
    } else if (e.key === 'Backspace' && !input.value && value.length > 0) {
    const suggestionSanitized = sanitizeCategoryName(suggestion);
    }
  };

  // Filter suggestions to avoid duplicates and invalid entries
  const removeTag = (tag: string) => {
    onChange(value.filter((t) => t !== tag));
  };

  const addTag = (tag: string) => {
    if (value.length >= maxTags) return;
    
    const sanitized = sanitizeCategoryName(tag);
    
    if (!sanitized || !isValidCategoryName(sanitized)) {
      return;
    }
    
    // Check for duplicates using normalized comparison
    const isDuplicate = value.some(existingTag => categoriesEqual(existingTag, sanitized));
    
    if (!isDuplicate) {
      const newValue = [...value, sanitized];
      onChange(newValue);
        setInputValue('');
    setOpen(false);
    inputRef.current?.focus();
    }
  };

  return (
    <div className="flex flex-wrap gap-2 p-2 border rounded-md bg-background">
      {value.map((tag) => (
        <Badge
          key={tag}
          variant="secondary"
          className="flex items-center gap-1 px-3 py-1"
        >
          {tag}
          <button
            type="button"
            className="ml-1 ring-offset-background rounded-full outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2"
            onClick={() => removeTag(tag)}
          >
            <X className="h-3 w-3 text-muted-foreground hover:text-foreground" />
          </button>
        </Badge>
      ))}
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <input
            ref={inputRef}
            disabled={disabled}
            className={cn(
              "flex-1 bg-transparent outline-none placeholder:text-muted-foreground min-w-[120px] text-sm",
              disabled && "cursor-not-allowed opacity-50"
            )}
            placeholder={value.length < maxTags ? placeholder : `Limite de ${maxTags} categorias atingido`}
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            onKeyDown={handleKeyDown}
          />
        </PopoverTrigger>
        {suggestions.length > 0 && (
          <PopoverContent className="w-[200px] p-0" align="start">
            <Command>
              <CommandGroup>
                {suggestions
                  .filter((s) => !value.includes(s) &&
    sanitizeCategoryName(s).toLowerCase().includes(inputValue.toLowerCase()) &&
    !value.some(existing => 
      sanitizeCategoryName(existing).toLowerCase() === sanitizeCategoryName(s).toLowerCase()
    ) &&
    isValidCategoryName(s)
  )
                  .map((suggestion) => (
                    <CommandItem
                      key={suggestion}
                      onSelect={() => addTag(suggestion)}
                      className="cursor-pointer"
                    >
                      {suggestion}
                    </CommandItem>
                  ))}
              </CommandGroup>
            </Command>
          </PopoverContent>
        )}
      </Popover>
    </div>
  );
}