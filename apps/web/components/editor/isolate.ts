// Keep Monaco in its original DOM node. A portal would recreate its model,
// selection and undo stack. Only the siblings outside the active panel are inert.
export function isolate(panel: HTMLElement, allowPopovers = false): () => void {
  const outside = new Set<HTMLElement>();
  function disable(node: Node): void {
    if (
      node instanceof HTMLElement &&
      !node.contains(panel) &&
      !node.inert &&
      !node.matches("script, style, link") &&
      !(allowPopovers && node.matches("[data-radix-popper-content-wrapper]"))
    ) {
      node.inert = true;
      outside.add(node);
    }
  }

  // Results can add actions and rotation can replace toolbars. Watch only
  // siblings along the route to the document, never Monaco's changing subtree.
  const observer = new MutationObserver((changes) => {
    for (const { addedNodes, removedNodes } of changes) {
      for (const node of removedNodes) {
        if (node instanceof HTMLElement && outside.delete(node))
          node.inert = false;
      }
      addedNodes.forEach(disable);
    }
  });
  for (
    let parent = panel.parentElement;
    parent;
    parent = parent.parentElement
  ) {
    for (const child of parent.children) disable(child);
    observer.observe(parent, { childList: true });
    if (parent === document.body) break;
  }
  return () => {
    observer.disconnect();
    for (const sibling of outside) sibling.inert = false;
  };
}
