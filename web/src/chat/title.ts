import { useEffect } from "react";

const NAME = "Kubelore";

/** Names the browser tab after what's on the screen. */
export function useTitle(title: string | undefined) {
  useEffect(() => {
    document.title = title ? `${title.slice(0, 60)} · ${NAME}` : `${NAME}: Kubernetes assistant`;
  }, [title]);
}
