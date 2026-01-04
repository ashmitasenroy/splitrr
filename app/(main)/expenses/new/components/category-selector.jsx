"use client";

import { useEffect, useState } from "react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { getCategoryIcon } from "@/lib/expense-categories";

export function CategorySelector({ categories, onChange, defaultValue }) {
  const [selectedCategory, setSelectedCategory] = useState(defaultValue || "");

  // Sync state if categories list loads or default value changes
  useEffect(() => {
    if (!selectedCategory && categories?.length > 0) {
      const defaultCat = categories.find((cat) => cat.isDefault) || categories[0];
      setSelectedCategory(defaultCat.id);
      if (onChange) onChange(defaultCat.id);
    }
  }, [categories, selectedCategory, onChange]);

  const handleCategoryChange = (categoryId) => {
    setSelectedCategory(categoryId);
    if (onChange) {
      onChange(categoryId);
    }
  };

  if (!categories || categories.length === 0) {
    return (
      <div className="h-10 w-full rounded-md border border-input bg-muted/50 px-3 py-2 text-xs text-muted-foreground italic flex items-center">
        Loading categories...
      </div>
    );
  }

  return (
    <Select value={selectedCategory} onValueChange={handleCategoryChange}>
      <SelectTrigger className="w-full bg-background focus:ring-primary/20 transition-all border-muted-foreground/20">
        <SelectValue placeholder="Select a category" />
      </SelectTrigger>
      <SelectContent className="max-h-[300px]">
        {categories.map((category) => {
          // Dynamically get the icon for the category
          const Icon = getCategoryIcon(category.id);
          
          return (
            <SelectItem 
              key={category.id} 
              value={category.id}
              className="cursor-pointer focus:bg-primary/5"
            >
              <div className="flex items-center gap-3 py-0.5">
                <div className="bg-primary/10 p-1.5 rounded-md">
                  <Icon className="h-3.5 w-3.5 text-primary" />
                </div>
                <span className="text-sm font-medium">{category.name}</span>
              </div>
            </SelectItem>
          );
        })}
      </SelectContent>
    </Select>
  );
}