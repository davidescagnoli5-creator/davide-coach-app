import plistlib,sys
p={'WFWorkflowActions':[{'WFWorkflowActionIdentifier':'is.workflow.actions.gettext','WFWorkflowActionParameters':{'UUID':'A1B2C3D4-0000-4000-8000-000000000001','WFTextActionText':'Meridian'}}],
 'WFWorkflowClientVersion':'2700.0.4','WFWorkflowHasOutputFallback':False,'WFWorkflowIcon':{'WFWorkflowIconGlyphNumber':61440,'WFWorkflowIconStartColor':431817727},
 'WFWorkflowImportQuestions':[],'WFWorkflowMinimumClientVersion':900,'WFWorkflowMinimumClientVersionString':'900','WFWorkflowName':'Prova','WFWorkflowOutputContentItemClasses':[],'WFWorkflowTypes':[]}
plistlib.dump(p,open(sys.argv[1],'wb'),fmt=plistlib.FMT_BINARY)
