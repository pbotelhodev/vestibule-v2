import {useLayoutEffect} from "react";
/** The first React commit owns loading from now on. */
export default function BootHandoff(){useLayoutEffect(()=>{document.getElementById("vestibule-boot")?.remove();},[]);return null;}
