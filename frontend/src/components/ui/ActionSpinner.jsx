import {LoaderCircle} from "lucide-react";
export default function ActionSpinner({label="Enviando",className="size-4"}){return <span data-loading-kind="action" role="status" aria-label={label} className="inline-flex shrink-0"><LoaderCircle aria-hidden="true" className={className+" motion-safe:animate-spin"}/></span>;}
