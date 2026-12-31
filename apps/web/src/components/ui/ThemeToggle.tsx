import { Moon, Sun } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "./Button";

export function ThemeToggle() {
  const [dark, setDark] = useState(() => {
    const saved = localStorage.getItem("briefready.theme");
    return saved ? saved === "dark" : document.documentElement.classList.contains("dark");
  });

  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
    localStorage.setItem("briefready.theme", dark ? "dark" : "light");
  }, [dark]);

  return (
    <Button
      variant="ghost"
      className="px-2"
      aria-label={dark ? "Switch to light theme" : "Switch to dark theme"}
      onClick={() => setDark((d) => !d)}
    >
      {dark ? <Sun size={16} /> : <Moon size={16} />}
    </Button>
  );
}
