const contestPrefixes=["Concurso:","Concurso -","Concurso –","Concurso —","Concurso público ","Concurso público:","Concurso publico ","Concurso publico:","Simulado de concurso ","Simulado de concurso:"];
// No exam-type column exists. Use explicit title labels only, never classify
// by subject; ENEM always belongs to university preparation.
// 35 public IDs reviewed against title + official source metadata in the
// unpublished archive: Câmara, Senado, courts, public finance, government
// internship and professional maritime selection (not university entrance).
// Stable IDs retain classification even if an editor corrects the title.
const archivedContestIds=[
 "a6cbce8d-be96-5605-a526-c947b6ee0d8d","6a842a54-669e-5a2b-aea1-a842df0c8329","98af0520-ca28-5804-a1be-1ac3c8085904","e468a588-0381-50e9-a52d-107d34c29281","97dd6329-54ae-50e5-a513-fcaacd4d08e0","05c1d3d2-ac7a-5c65-af81-c39f0d4826b9","1b091ed3-edc8-5121-a4bc-87e45c60ee8b","9f120bbf-b68f-5bc0-a6a7-129c0a1ce30c","6d1ee862-498c-541e-aa37-471114b5bdef","9f3b1236-54e9-5ffe-a230-0bef9740f043","97dc50ac-432d-5e84-ac3d-bd640c361169","14adb453-2c1d-5c12-a3dd-ad29a8c6ece2","5b8272ff-f2d7-5159-a839-95c6cb5aad18","395b2e25-5c81-5d96-a558-2f92a433c71c","6387ce3c-a9e6-5c2f-afc3-d550be822bed","9a543d0e-4d6e-57a7-a841-ce229405694b","710e8d99-384a-5980-aa4f-b03ea99ccc20","d4a2db10-fd01-57b1-a9f5-aaac46ce49de","01af0767-9873-5645-abe8-a9666325c346","3eb8b691-d27b-55fc-a376-c34cc5d2937c","0171e7be-257c-53d9-ae23-d8731e750b26","335fbe35-9bf9-5dbc-af94-bba86f9d9213","5c22f8b3-dcb5-50fa-a53e-a00be6f0988a","74719475-6bf6-5567-a63b-cdcddc3bcf7f","98151043-8c8e-59de-a283-6d51374db995","314dabdb-1ba1-57cc-a34c-28e26a9386ed","d3848a83-20aa-55a8-a724-8de84101a98e","5a92b251-8207-5eb5-ab9c-5bff54d356ca","b37012b6-28df-5f0a-a7f2-103fe630d929","a8c91251-d89e-53cf-a85a-05bcd3c2775c","f47e70b1-ca85-5a22-a218-11bd1209c729","eb02406a-24d5-507b-a5c6-0cc9b2b8aaf7","f12b9ebc-4e99-547f-a82e-e151c6841621","14ba4112-b966-5c65-a99a-ccaa152260e4","bac72952-77c8-5cc5-a83e-44e63be6f7ff"
];
const contestWhere={enemYear:null,OR:[{publicId:{in:archivedContestIds}},...contestPrefixes.map(prefix=>({title:{startsWith:prefix,mode:"insensitive"}}))]};
function examTypeWhere(type){
 if(type==="concursos")return contestWhere;
 if(type==="vestibulares")return {NOT:contestWhere};
 return null;
}
module.exports={examTypeWhere,contestPrefixes,archivedContestIds};
