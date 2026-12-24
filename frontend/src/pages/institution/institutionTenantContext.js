import { createContext,useContext } from "react";
export const InstitutionTenantContext=createContext(null);
export const useInstitutionTenant=()=>useContext(InstitutionTenantContext);
