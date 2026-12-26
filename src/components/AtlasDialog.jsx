import React, { useEffect, useRef } from "react";

/** Native modal provides an inert page, tab containment and focus restoration. */
export default function AtlasDialog({ children, onClose, ...props }) {
  const ref = useRef(null);
  useEffect(() => {
    const node = ref.current;
    const origin = document.activeElement;
    if (!node.open) node.showModal();
    return () => { if (node.open) node.close(); if (origin?.isConnected) origin.focus({preventScroll:true}); };
  }, []);
  return <dialog {...props} aria-modal="true" ref={ref}
    onCancel={e=>{ e.preventDefault(); onClose(); }}
    onClick={e=>{ if(e.target!==ref.current) return; const b=e.currentTarget.getBoundingClientRect(); if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom) onClose(); }}
  >{children}</dialog>;
}
