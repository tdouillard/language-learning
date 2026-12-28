/* The Hub kit's custom elements (registered by defineHubElements() in main.tsx), as JSX intrinsic elements. Their
   properties (auth, labels) are set through refs, not as JSX props. */
import type { DetailedHTMLProps, HTMLAttributes } from "react";

type HubElementProps = DetailedHTMLProps<HTMLAttributes<HTMLElement>, HTMLElement>;

declare module "react" {
  namespace JSX {
    interface IntrinsicElements {
      "hub-profile-menu": HubElementProps & { "no-settings"?: boolean; "settings-label"?: string };
      "hub-no-access": HubElementProps & { "hub-url"?: string; "app-name"?: string };
      "hub-settings": HubElementProps & { "hash-nav"?: boolean };
      "hub-changelog": HubElementProps & { version?: string; "app-id"?: string; lang?: string; langs?: string };
    }
  }
}
