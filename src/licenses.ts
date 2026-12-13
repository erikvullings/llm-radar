export interface LicenseSummary {
 category:string;commercial_use:'allowed'|'conditional'|'disallowed'|'unknown';
 requires_commercial_license:boolean|null;permissive:boolean|null;
}
export interface LicenseInfo extends LicenseSummary {
 identifiers:string[];expression:string;declared_name:string|null;combination:string;
 source:string;terms_source:string;notes:string[];
}
export interface EffectiveLicense extends LicenseSummary {
 upstream:(LicenseSummary&{id:string;expression:string;source:string})[];ancestry_incomplete:boolean;
}
export const licenseLabels:Record<string,string>={permissive:'Permissive',conditional:'Copyleft / conditional',noncommercial:'Noncommercial / research only','paid-commercial':'Paid / separate commercial license',custom:'Custom / restricted',unknown:'Unknown / ambiguous',mixed:'Mixed obligations'};
export interface LicenseFilters {mode:string;excludePaid:boolean;knownOnly:boolean}
export function matchesLicense(model:{effective_license?:EffectiveLicense},filters:LicenseFilters){
 const info=model.effective_license;
 if(filters.excludePaid&&info?.requires_commercial_license===true)return false;
 if(filters.knownOnly&&(!info||info.commercial_use==='unknown'||info.requires_commercial_license===null||info.permissive===null))return false;
 if(filters.mode==='permissive')return info?.permissive===true;
 if(filters.mode==='commercial')return info?.commercial_use==='allowed'||info?.commercial_use==='conditional'&&info.requires_commercial_license===false;
 if(filters.mode==='noncommercial')return info?.commercial_use==='disallowed';
 if(filters.mode==='paid')return info?.requires_commercial_license===true;
 return true;
}
