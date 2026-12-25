import {useEffect} from "react";
import Loading from "./Loading";
export default function ExternalRedirect({url}){useEffect(()=>{if(url)window.location.replace(url);},[url]);return <Loading label="Redirecionando…"/>;}
