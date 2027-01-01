import { useEffect } from "react";

const selector = '[data-staff-modal][role="dialog"]';
const focusables = dialog => [...dialog.querySelectorAll(
  'button:not(:disabled),a[href],input:not(:disabled):not([type=hidden]),select:not(:disabled),textarea:not(:disabled),[tabindex]:not([tabindex="-1"])'
)].filter(node => node.getClientRects().length && !node.closest('[inert],[aria-hidden="true"]'));

// Native dialog handles focus itself. Custom Staff portals are kept inside the
// active dialog, including nested record/action dialogs, and restore focus on close.
export default function useStaffDialogFocus() {
  useEffect(() => {
    const previous = new Map();
    const active = () => {
      if (document.querySelector('dialog:modal')) return null;
      return [...document.querySelectorAll(selector)].filter(node => node.getClientRects().length)
        .sort((a,b)=> (Number(getComputedStyle(a.parentElement).zIndex)||0) - (Number(getComputedStyle(b.parentElement).zIndex)||0)).at(-1);
    };
    const focus = () => {
      for (const [dialog,trigger] of previous) {
        if (!dialog.isConnected) {
          previous.delete(dialog);
          if (trigger?.isConnected && !document.querySelector('dialog:modal')) trigger.focus({preventScroll:true});
        }
      }
      const top=active();
      if (!top || previous.has(top)) return;
      previous.set(top,document.activeElement);
      if (!top.contains(document.activeElement)) {
        const first=focusables(top)[0];
        if (first) first.focus({preventScroll:true});
        else { top.tabIndex=-1;top.focus({preventScroll:true}); }
      }
    };
    const observer=new MutationObserver(focus);
    observer.observe(document.body,{childList:true,subtree:true});
    const keydown = event => {
      const top=active();if(!top) return;
      if (event.key==="Escape") {
        const close=[...top.querySelectorAll('button[type="button"]')].find(button =>
          /^(Fechar|Cancelar)(\s|$)/i.test(button.getAttribute("aria-label")||button.textContent.trim())
        );
        if (close) {
          event.preventDefault();event.stopImmediatePropagation();
          if (!close.disabled) close.click();
        }
        return;
      }
      if(event.key!=="Tab") return;
      const nodes=focusables(top),first=nodes[0],last=nodes.at(-1);
      if (!first) {event.preventDefault();return;}
      if (!top.contains(document.activeElement) || event.shiftKey&&document.activeElement===first || !event.shiftKey&&document.activeElement===last) {
        event.preventDefault();(event.shiftKey?last:first).focus();
      }
    };
    document.addEventListener("keydown",keydown,true);
    return ()=>{observer.disconnect();document.removeEventListener("keydown",keydown,true);};
  },[]);
}
