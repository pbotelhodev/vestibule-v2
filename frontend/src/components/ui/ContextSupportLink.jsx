import {Link} from "react-router-dom";
import {LifeBuoy} from "lucide-react";
import {supportCategoryTitle} from "../../services/supportCategories";
export default function ContextSupportLink({category,school=false,children="Precisa de ajuda?",onClick,className=""}){
 if(!supportCategoryTitle(category,school?"ESCOLA":"PESSOAL"))return null;
 return <Link to={(school?"/aluno/perfil":"/student/perfil")+"?suporte="+encodeURIComponent(category)+"#chamados"} onClick={onClick} className={"inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 "+className}><LifeBuoy size={16} aria-hidden="true"/>{children}</Link>;
}
