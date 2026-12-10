// Small version tag pinned to the bottom-right of every page.
// To release a new version, change "version" in frontend/package.json.
import { version } from "../../package.json";

const AppVersion = () => (
  <div
    className="fixed bottom-1.5 right-3 z-40 select-none pointer-events-none text-[10px] font-medium text-gray-400 print:hidden"
    aria-label={`App version ${version}`}
  >
    v{version}
  </div>
);

export default AppVersion;
