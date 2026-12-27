# Changelog

## v5.0.0
release

## v4.6.0
✅ when user point at a note , display the labe and the value
✅ the node pointing at will projet to the flooor

## v4.5.1
3d mode radar floor labe

## v4.5.0
3d mode radar floor

## v4.4.0
setting page

## v4.3.1
resixzer ui

## v4.3.0
allow user to drag to adjust the size of eahc window/card

## v4.2.5
3d mode loght mode backgroing

## v4.2.4
change branch card dont trigger "unsave change" and woulnt enable save button and cant save

## v4.2.3.5
alchemy fill

## v4.2.3.4
sea clan fill

## v4.2.3.3
werewolf fill

## v4.2.3.2
blood score fill

## v4.2.3.1
factions corrections and mage score fill

## v4.2.3 
waitForChart Cleanup

## v4.2.2
summaryLines

## v4.2.1
summaryLabel relocation

## v4.2.0
3d tower class lable toggle

## v4.1.0
✅ control-dect class selecter disable

## v4.0.5s
✅ rotate oposite direction to the mouse movement

## v4.0.4
✅ multi tower

## v4.0.3 - color
✅ label matching color
✅ tower uniform color : each and every radar belong the the same tower should be the same as color as the profike-slot-card, same logic as 2d mode

## v4.0.2
✅ label location

## v4.0.1
✅ lable name

## v4.0.0
✅ multipuls radar(from same faction and branch, just different calss)
✅ distence between each "class" is determin by the hight value
✅ connect and became a 3d object
✅ 主指標與次級指標：2D 雷達圖已經有「主指標收合」、「單一主指標子指標」與「展開全部子指標」三種視圖，3D 也能沿用同一套 getVisibleMetrics 與分數計算規則。

## V3.6.8
add new faction - missing : classes, progile name

## v3.6.7
default values for new branch and new class

## v3.6.6
when metric create default have 1 submetric which values is default as 0

## v3.6.5
editing score would not triger "unsave change"

## v3.6.4
configerable title

## v3.6.3
clean up

## v3.6.2 - metrics collapes mode lable coloring
when radar is on metrics collapes mode, lables should also be colored

## v3.6.1
white background white word

## v3.6.0
✅ pdf
✅ image(jpeg,png)

## V3.5.0
✅ murge all datas into 1 json for easyier ditrabution

## v3.4.0
a "..." button similar to brower's "setting and more" to contain dark mode export and import buttons

## v3.4.0
- export : save unchane to loacalstorage and export loacalstorage
    - json
        - each as individul json

## v3.3.0
✅ Metric Editor tabs 
    ✅ metrics list 
        ✅ can add or delete
        ✅ metrics card 
            ✅ edit id,name,dicriptionand weight
            ✅ sub metrics list
                ✅ can add or delete
                ✅ sub metrics card 
                    ✅ edit id,name,dicriptionand weight

## v3.2.1
fix factions Editor tabs - Basic Information no showing all

## v3.2.0
extract the commen code between branch and class menagment and put it in editor pannel

## v3.1.1
editingProfileKey show outside score editor

## v3.1.0 - finish factions Editor tabs
✅change ProfileNamesto ProfileNames
✅murge name and ProfileNames
✅create factions Editor tabs
✅ add conten : Basic Information 
✅ add conten : Branch Management
✅ add conten : Class Management

✅ add conten : 
Class Management
────────────────────
血奴
子爵
伯爵
侯爵
公爵
親王
血祖
+ Add Class
class card : 
────────────────────
Name [侯爵]   [back to List]
ID [blood-marquis]
Height [9]
Description [靈肉合一高度凝練...]

## v3.0.1 - fix onAddFaction and onAddBranch

## v3.0.0 - data storga refector
✅add Import button
✅localstorage should have empty values
✅Import → localStorage
✅radar display from localStorage

✅Phase 1 Define LocalStorage schema
✅Phase 2 Create storage helpers
✅Phase 3 Populate localStorage from current JSON
✅Phase 4 Verify LocalStorage structure
✅Phase 5 Make radar read LocalStorage first
✅Phase 6 Setup Import (auto import if localstorage is empty)


## v2.24.1
✅ Save → localStorage

## v2.24.0 

editor-level save and discard workflow
- ui :
Faction[ 血族 ▼ ] [＋] [🗑]
────────────────────
[基本資料][分支][階位]
────────────────────
(content)
────────────────────
Unsaved Changes *
[Save] [Discard]

## v2.23.0 - Branch Management
commit*6
✅ Branch List View
✅ Select Branch
✅ Branch Detail View
✅ Add Branch
✅ Delete Branch

## v2.22.0 - Basic Information
✅ id, name, color, discriptions, Profile Names(may be could be use for all 3 editor)
✅ ui : 
    ────────────────────
    ID [blood-clan]
    Profile Names [血族]
    Color [3]
    Description [ 活躍於內陸帝國陰影的古老貴族... ]

## v2.21.0 - feat: add faction deletion workflow
✅ [- Delete ] : 
✅conferm delete
✅Then remove from memory
✅Pick next faction
✅If last faction Prevent deletion.

## v2.20.0 - add faction creation workflow

✅ [+ Add] : 
✅1. Create faction in memory
✅2. Add to data3. Auto select it
✅3. Auto select it
✅4. Open Basic Information tab5. Render
✅5. Render

## v2.19.1
✅ create factions Editor tabs
✅ bug:when refesh page after change to faction or metric , the editor panel cant open, must clear localStorage and reload agian , why ?
✅ bug:the placeholder.textContent = '指標編輯器開發中'; also apper when on faction editor.
✅ ui : 
    Faction [ xx ▼ ] [+ Add] [- Delete ]
    ────────────────
    [基本資料] [分支] [階位] [顯示名稱]
    ────────────────
    (editor content)

## v2.19.0
Data Model Cleanup
- Rename scoreProfileNames → profileNames
- Merge faction name and profileNames
- Update affected JSON files
- Update profile loading logic
- Update profile display logic


## v2.18.1
move editor shell into html

## v2.18.0
add metrics and faction button

## v2.17.0
organize program files

## v2.16.1
fix editor header

## v2.16.0 
restructur scoreEditor.js

## v2.15.0 
main.js
├─ loadApp()
└─ initializeApp()
✅ theme.js
~ ✅ stateManager.js : syncState()
✅ editorPanel.js 

## v2.14.0 
main.js
├─ loadApp()
└─ initializeApp()
✅ theme.js
~ ✅ stateManager.js : syncState()
editorPanel.js

## v2.13.0 
main.js
├─ loadApp()
└─ initializeApp()
✅ theme.js
stateManager.js
editorPanel.js

## v2.12.0
refector css and html

## v2.11.0
✅ ui improvement

## v2.10.0
✅ tab.textContent use getProfileKey instead of "比較A/B/C"

## v2.9.2
enable reset button after values changed

## v2.9.1
ui improvement
✅ metrics lable coloring(same as radar)

## v2.9.0
Add Edditor

## v2.8.0
✅metricToggles also effect expand mode. expand mode show those enableed sub metrics

## v2.7.0
✅color or add prefix to the sub metrics labes

## v2.6.0
✅ 展開全部主指標的子指標（目前共 24 項），可同時比較所選體系／分支／階位

## V2.5.0
Dark Mode

## v2.4.0
✅ compare with up to three selector cards instead of a large set of buttons

## v2.3.0
### Support Compleate Json Structur
✅ compare different branches and classes/ranks within each system
✅ can compare with different factions's different baranch's differen classes

## v2.2.0
### Completed UI improvements
- Compare multiple branches from the same 體系.
- Use 體系／分支 names in comparison controls.
- Widen the widget and improve responsive metric and selection buttons.

## v2.1.0
- json
    ✅ create
        ✅ system configs : system settings
        ✅ radar configs : factions, classes , metrics and sub-metrics
        ✅ datas : datas
    ✅ implement json format
- radar 
    ✅ basic display
        ✅ intail
            ✅ point and show
            ✅ detail intail
        ✅ compares
            ✅ factions
            ✅ metrics
    ✅ sub radar