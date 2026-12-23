import { useState } from "react";
import { Type } from "lucide-react";
import {
  CONTRAST_OPTIONS,
  FONT_OPTIONS,
  SIZE_OPTIONS,
  loadReadingPrefs,
  saveReadingPrefs,
  type ContrastChoice,
  type FontChoice,
  type ReadingPrefs,
  type SizeChoice,
} from "@/lib/readingPrefs";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export default function ReadingPrefsMenu() {
  const [prefs, setPrefs] = useState<ReadingPrefs>(loadReadingPrefs);

  const update = (next: ReadingPrefs) => {
    setPrefs(next);
    saveReadingPrefs(next);
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            variant="outline"
            size="sm"
            aria-label="Opções de leitura: fonte, tamanho e contraste"
            data-testid="reading-prefs-button"
          />
        }
      >
        <Type className="size-4" /> Leitura
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64">
        <DropdownMenuGroup>
          <DropdownMenuLabel>Fonte</DropdownMenuLabel>
          <DropdownMenuRadioGroup
            value={prefs.font}
            onValueChange={(v) => update({ ...prefs, font: v as FontChoice })}
          >
            {FONT_OPTIONS.map((o) => (
              <DropdownMenuRadioItem
                key={o.value}
                value={o.value}
                data-testid={`font-option-${o.value}`}
                closeOnClick={false}
              >
                <span className="flex flex-col">
                  <span style={{ fontFamily: `var(--app-font-${o.value})` }}>{o.label}</span>
                  <span className="text-xs text-muted-foreground">{o.hint}</span>
                </span>
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          <DropdownMenuLabel>Tamanho do texto</DropdownMenuLabel>
          <DropdownMenuRadioGroup
            value={prefs.size}
            onValueChange={(v) => update({ ...prefs, size: v as SizeChoice })}
          >
            {SIZE_OPTIONS.map((o) => (
              <DropdownMenuRadioItem
                key={o.value}
                value={o.value}
                data-testid={`size-option-${o.value}`}
                closeOnClick={false}
              >
                {o.label}
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          <DropdownMenuLabel>Contraste</DropdownMenuLabel>
          <DropdownMenuRadioGroup
            value={prefs.contrast}
            onValueChange={(v) => update({ ...prefs, contrast: v as ContrastChoice })}
          >
            {CONTRAST_OPTIONS.map((o) => (
              <DropdownMenuRadioItem
                key={o.value}
                value={o.value}
                data-testid={`contrast-option-${o.value}`}
                closeOnClick={false}
              >
                {o.label}
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
