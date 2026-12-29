// Where to show a dropdown list (position: fixed) so none of it is cut off by the
// screen: below its button, or above it when there is more room there. The list
// scrolls inside `listMaxHeight`. `chrome` is the height of the search box above it.
export const dropdownPosition = (rect, { listHeight = 400, chrome = 56, minWidth = 280, gap = 6 } = {}) => {
  const viewportHeight = window.innerHeight;
  const below = viewportHeight - rect.bottom - gap * 2;
  const above = rect.top - gap * 2;
  const openUp = below < listHeight + chrome && above > below;
  const width = Math.max(rect.width, minWidth);
  return {
    top: openUp ? "auto" : rect.bottom + gap,
    bottom: openUp ? viewportHeight - rect.top + gap : "auto",
    left: Math.max(gap, Math.min(rect.left, window.innerWidth - width - gap)),
    width,
    listMaxHeight: Math.max(120, Math.min(listHeight, (openUp ? above : below) - chrome)),
  };
};
