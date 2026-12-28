#!/usr/bin/env python3
"""Generate the checked-in Xcode project using only Python; never builds/signs/uploads."""
from pathlib import Path
import hashlib, json, plistlib

root = Path(__file__).resolve().parents[2]
ios = root / 'native/ios'
objects = {}
def uid(name): return hashlib.sha256(name.encode()).hexdigest()[:24].upper()
def add(key_name, **value):
    key=uid(key_name); objects[key]=value; return key
def ref(path, kind, tree='<group>'):
    return add('file:'+path, isa='PBXFileReference', lastKnownFileType=kind, path=path, sourceTree=tree)
base=ref('Configuration/Base.xcconfig','text.xcconfig')
resources=['Resources/bridge.js','Resources/recovery.css','Resources/Recovery.html','Resources/dm-sans-400.woff2','Resources/dm-sans-500.woff2','Resources/dm-sans-600.woff2','Resources/dm-sans-700.woff2','Resources/PrivacyInfo.xcprivacy','Resources/Assets.xcassets']
kinds={'.css':'text.css','.js':'sourcecode.javascript','.html':'text.html','.xcprivacy':'text.xml','.xcassets':'folder.assetcatalog','.woff2':'file'}
resource_refs=[ref(p,kinds[Path(p).suffix]) for p in resources]
source_refs={name:[ref(str(p.relative_to(ios)),'sourcecode.swift') for p in sorted((ios/name).glob('*.swift'))] for name in ['Qard','QardTests','QardUITests']}
products=[]
for name in source_refs:
    product=add('product:'+name, isa='PBXFileReference', explicitFileType='wrapper.application' if name=='Qard' else 'wrapper.cfbundle', path=name+('.app' if name=='Qard' else '.xctest'), sourceTree='BUILT_PRODUCTS_DIR')
    products.append(product)
    sources=add('sources:'+name,isa='PBXSourcesBuildPhase',buildActionMask=2147483647,files=[add('build:'+p,isa='PBXBuildFile',fileRef=p) for p in source_refs[name]],runOnlyForDeploymentPostprocessing=0)
    res=add('resources:'+name,isa='PBXResourcesBuildPhase',buildActionMask=2147483647,files=[add('resource:'+p,isa='PBXBuildFile',fileRef=p) for p in resource_refs] if name=='Qard' else [],runOnlyForDeploymentPostprocessing=0)
    frameworks=add('frameworks:'+name,isa='PBXFrameworksBuildPhase',buildActionMask=2147483647,files=[],runOnlyForDeploymentPostprocessing=0)
    configs=[]
    for variant in ['Debug','Release']:
        settings={'PRODUCT_NAME':name,'SWIFT_VERSION':'5.0','IPHONEOS_DEPLOYMENT_TARGET':'17.0','SDKROOT':'iphoneos','TARGETED_DEVICE_FAMILY':'1,2','CODE_SIGN_STYLE':'Automatic','SWIFT_OPTIMIZATION_LEVEL':'-Onone' if variant=='Debug' else '-O','SWIFT_ACTIVE_COMPILATION_CONDITIONS':'DEBUG' if variant=='Debug' else '', 'ENABLE_TESTABILITY':'YES' if variant=='Debug' else 'NO'}
        if name=='Qard': settings.update({'INFOPLIST_FILE':'Info.plist','CODE_SIGN_ENTITLEMENTS':'Qard.entitlements','ASSETCATALOG_COMPILER_APPICON_NAME':'AppIcon','CURRENT_PROJECT_VERSION':'1','MARKETING_VERSION':'0.1.0'})
        else:
            settings.update({'GENERATE_INFOPLIST_FILE':'YES','PRODUCT_BUNDLE_IDENTIFIER':'app.myqard.ios.'+name})
            if name=='QardTests': settings.update({'TEST_HOST':'$(BUILT_PRODUCTS_DIR)/Qard.app/Qard','BUNDLE_LOADER':'$(TEST_HOST)'})
            else: settings['TEST_TARGET_NAME']='Qard'
        configs.append(add('config:'+name+variant,isa='XCBuildConfiguration',baseConfigurationReference=base,buildSettings=settings,name=variant))
    configlist=add('configs:'+name,isa='XCConfigurationList',buildConfigurations=configs,defaultConfigurationIsVisible=0,defaultConfigurationName='Release')
    deps=[]
    if name!='Qard':
        proxy=add('proxy:'+name,isa='PBXContainerItemProxy',containerPortal=uid('project'),proxyType=1,remoteGlobalIDString=uid('target:Qard'),remoteInfo='Qard')
        deps=[add('dependency:'+name,isa='PBXTargetDependency',target=uid('target:Qard'),targetProxy=proxy)]
    add('target:'+name,isa='PBXNativeTarget',buildConfigurationList=configlist,buildPhases=[sources,frameworks,res],buildRules=[],dependencies=deps,name=name,productName=name,productReference=product,productType={'Qard':'com.apple.product-type.application','QardTests':'com.apple.product-type.bundle.unit-test','QardUITests':'com.apple.product-type.bundle.ui-testing'}[name])
productgroup=add('products',isa='PBXGroup',children=products,name='Products',sourceTree='<group>')
main=add('rootgroup',isa='PBXGroup',children=[base,*sum(source_refs.values(),[]),*resource_refs,ref('Info.plist','text.plist.xml'),ref('Qard.entitlements','text.plist.entitlements'),productgroup],sourceTree='<group>')
configs=[add('projectconfig:'+n,isa='XCBuildConfiguration',buildSettings={'CLANG_ENABLE_MODULES':'YES','CLANG_ENABLE_OBJC_ARC':'YES','ALWAYS_SEARCH_USER_PATHS':'NO','SWIFT_VERSION':'5.0','IPHONEOS_DEPLOYMENT_TARGET':'17.0'},name=n) for n in ['Debug','Release']]
add('projectconfigs',isa='XCConfigurationList',buildConfigurations=configs,defaultConfigurationIsVisible=0,defaultConfigurationName='Release')
add('project',isa='PBXProject',attributes={'BuildIndependentTargetsInParallel':'YES','LastUpgradeCheck':'2600'},buildConfigurationList=uid('projectconfigs'),compatibilityVersion='Xcode 14.0',developmentRegion='fr',hasScannedForEncodings=0,knownRegions=['fr','en','Base'],mainGroup=main,productRefGroup=productgroup,projectDirPath='',projectRoot='',targets=[uid('target:'+n) for n in source_refs])
def encode(value, depth=0):
    if isinstance(value,dict):return '{\n'+''.join('\t'*(depth+1)+json.dumps(str(k))+ ' = '+encode(v,depth+1)+';\n' for k,v in value.items())+'\t'*depth+'}'
    if isinstance(value,list):return '('+', '.join(encode(v,depth+1) for v in value)+')'
    if isinstance(value,int):return str(value)
    return json.dumps(value)
project={'archiveVersion':1,'classes':{},'objectVersion':56,'objects':objects,'rootObject':uid('project')}
(ios/'Qard.xcodeproj/project.pbxproj').write_text('// !$*UTF8*$!\n'+encode(project)+'\n')
plist={'CFBundleDevelopmentRegion':'fr','CFBundleDisplayName':'Qard','CFBundleExecutable':'$(EXECUTABLE_NAME)','CFBundleIdentifier':'$(PRODUCT_BUNDLE_IDENTIFIER)','CFBundleInfoDictionaryVersion':'6.0','CFBundleName':'$(PRODUCT_NAME)','CFBundlePackageType':'APPL','CFBundleShortVersionString':'$(MARKETING_VERSION)','CFBundleVersion':'$(CURRENT_PROJECT_VERSION)','LSRequiresIPhoneOS':True,'QardOrigin':'$(QARD_ORIGIN)','UIApplicationSceneManifest':{'UIApplicationSupportsMultipleScenes':False,'UISceneConfigurations':{'UIWindowSceneSessionRoleApplication':[{'UISceneConfigurationName':'Qard','UISceneDelegateClassName':'$(PRODUCT_MODULE_NAME).SceneDelegate'}]}},'UILaunchScreen':{},'UISupportedInterfaceOrientations':['UIInterfaceOrientationPortrait','UIInterfaceOrientationLandscapeLeft','UIInterfaceOrientationLandscapeRight'],'NSCameraUsageDescription':'Prendre une photo pour votre portrait ou votre bannière Qard.','NSPhotoLibraryUsageDescription':'Choisir une photo pour votre portrait ou votre bannière Qard.','NSAppTransportSecurity':{'NSAllowsLocalNetworking':True}}
plist['UISupportedInterfaceOrientations~ipad'] = ['UIInterfaceOrientationPortrait', 'UIInterfaceOrientationPortraitUpsideDown', 'UIInterfaceOrientationLandscapeLeft', 'UIInterfaceOrientationLandscapeRight']
(ios/'Info.plist').write_bytes(plistlib.dumps(plist))
(ios/'Resources/PrivacyInfo.xcprivacy').write_bytes(plistlib.dumps({'NSPrivacyTracking':False,'NSPrivacyTrackingDomains':[],'NSPrivacyAccessedAPITypes':[]}))
# The manifest covers native API use only. App Store data labels must include backend data.
def buildref(name):return f'<BuildableReference BuildableIdentifier="primary" BlueprintIdentifier="{uid("target:"+name)}" BuildableName="{name}{".app" if name=="Qard" else ".xctest"}" BlueprintName="{name}" ReferencedContainer="container:Qard.xcodeproj"/>'
scheme=f'''<?xml version="1.0" encoding="UTF-8"?>
<Scheme LastUpgradeVersion="2600" version="1.7">
 <BuildAction parallelizeBuildables="YES" buildImplicitDependencies="YES"><BuildActionEntries><BuildActionEntry buildForTesting="YES" buildForRunning="YES" buildForProfiling="YES" buildForArchiving="YES" buildForAnalyzing="YES">{buildref('Qard')}</BuildActionEntry></BuildActionEntries></BuildAction>
 <TestAction buildConfiguration="Debug" selectedDebuggerIdentifier="Xcode.DebuggerFoundation.Debugger.LLDB" selectedLauncherIdentifier="Xcode.IDEFoundation.Launcher.LLDB" shouldUseLaunchSchemeArgsEnv="YES"><Testables><TestableReference skipped="NO">{buildref('QardTests')}</TestableReference><TestableReference skipped="NO">{buildref('QardUITests')}</TestableReference></Testables></TestAction>
 <LaunchAction buildConfiguration="Debug" selectedDebuggerIdentifier="Xcode.DebuggerFoundation.Debugger.LLDB" selectedLauncherIdentifier="Xcode.IDEFoundation.Launcher.LLDB" launchStyle="0" useCustomWorkingDirectory="NO" ignoresPersistentStateOnLaunch="NO" debugDocumentVersioning="YES" allowLocationSimulation="NO"><BuildableProductRunnable runnableDebuggingMode="0">{buildref('Qard')}</BuildableProductRunnable></LaunchAction>
 <ProfileAction buildConfiguration="Release" shouldUseLaunchSchemeArgsEnv="YES" savedToolIdentifier="" useCustomWorkingDirectory="NO" debugDocumentVersioning="YES"><BuildableProductRunnable runnableDebuggingMode="0">{buildref('Qard')}</BuildableProductRunnable></ProfileAction>
 <AnalyzeAction buildConfiguration="Debug"/><ArchiveAction buildConfiguration="Release" revealArchiveInOrganizer="YES"/>
</Scheme>'''
(ios/'Qard.xcodeproj/xcshareddata/xcschemes/Qard.xcscheme').write_text(scheme)
print('Xcode project generated. No Xcode build was performed.')
