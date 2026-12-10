§MBEL:5.0

[VISION]
@project::BillingReport
@purpose::InternalWebapp{sync licenses+subscriptions ← StreamOne ION+Acronis+NinjaOne+SentinelOne → report per customer: cost+price charged+margin}

[PROBLEMS]
Cost per license line ← vendor platforms (ION source of truth for cost)
Price charged to client¬in ION → entered+maintained manually in app
Margin::price-cost{per line, aggregated per customer}
Usage data (Acronis backup, NinjaOne devices, SentinelOne agents) mapped to own customers → coverage vs billed

[USERS]
AdministrationBilling{prepares invoices+checks margins}
Management{margins+profitability per customer}
SignIn::Microsoft Entra ID{tenant accounts, optional email allowlist}

[SUCCESS]
LessManualWork{automatic syncs ¬exports+Excel}
NoUnbilledLicense{every license paid to vendor → rebilled to right customer}
ReliableMargins{cost+price+margin per customer correct+current}

[CONSTRAINTS]
!MicrosoftAuth::BehaviorUntouchable{flow+token validation+allowlist ¬change; code cleanup allowed, ¬excluded from lint; test_auth.py proves}
  ←User 2026-12-10{clarified same day: functionality, ¬code quality}
  scope::backend/app/security.py+frontend/src/auth/*+MSAL config{VITE_ENTRA_*,ENTRA_*}

[NEXT]
?LiveApis{ION+Acronis+NinjaOne+SentinelOne mock→live with real credentials}
?ProductionDeploy{deploy script+domain, maybe CI/CD}
