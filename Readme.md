# Features

✅ css
    ✅ inspect arcitacture
    ✅ update one by one
✅ json
    ✅ create
        ✅ system configs : system settings
        ✅ radar configs : factions, classes , metrics and sub-metrics
        ✅ datas : datas
            ✅ compare different branches and classes/ranks within each system
    ✅ implement json format
    - compare values horizontally with each factions each branchs each classes to set valuse
✅ radar 
    ✅ basic display
        ✅ intail
            ✅ point and show
            ✅ detail intail
        ✅ compares
            ✅ systems and branches (including branches from one system)
            ✅ metrics
    ✅ sub radar
    ✅ expand mode : all sub metrics
        ✅ 展開全部主指標的子指標（目前共 24 項），可同時比較所選體系／分支／階位
        ✅ color or add prefix to the sub metrics labes
        ✅ 主指標篩選同步套用至展開模式，只顯示已啟用主指標所屬的子指標
    ✅ different levelsgit 
        ✅ can compare with different factions's different baranch's differen classes
        ✅ compare with up to three selector cards instead of a large set of buttons
    ✅ 3d : Three.js or  p5.js or 純原生 Canvas / WebGL
        - find a way to make 3d comparison easyer, may be mix the color of overlap sections e.g. wearwolf is red and mage is blue overlap part is purpel
        ✅ radar
            ✅ multipuls radar(from same faction and branch, just different calss)
            ✅ distence between each "class" is determin by the hight value
            ✅ connect and became a 3d object
            ✅ 主指標與次級指標：2D 雷達圖已經有「主指標收合」、「單一主指標子指標」與「展開全部子指標」三種視圖，3D 也能沿用同一套 getVisibleMetrics 與分數計算規則。
        ✅ controller
            ✅ MVP : simple toggle to enabel 3d mode
            ✅ different controls-deck , i think the way to select what to disply on 3d mode is by control-dect, when change to 3d mod, the class list will be disable .
            ✅ move around
            ✅ roate view
            ✅s pick class/branch/faction
    ✅ editor pannel
        ✅ value editor
            ✅ edit submetric values with sliders in a right-side drawer, switch between comparison profiles, auto-save locally, and restore original values
                ✅ ui improvement
                    ✅ metrics lable coloring(same as radar)
                    ✅ reset button not working, need to close and reopen editor or refresh page for it to be enabled
                    ✅ tab.textContent use getProfileKey instead of "比較A/B/C"
        ✅ Metric Editor tabs 
            ✅ metrics list 
                ✅ can add or delete
                ✅ metrics card 
                    ✅ edit id,name,dicriptionand weight
                    ✅ sub metrics list
                        ✅ can add or delete
                        ✅ sub metrics card 
                            ✅ edit id,name,dicriptionand weight
        ✅ factions Editor tabs
            ✅ 0. fections selecter or add new fections
                ✅ ui 
                ✅ [+ Add] : 
                    ✅1. Create faction in memory
                    ✅2. Add to data3. Auto select it
                    ✅3. Auto select it
                    ✅4. Open Basic Information tab5. Render
                    ✅5. Render
                ✅ [- Delete ] : 
                    ✅conferm delete
                    ✅Then remove from memory
                    ✅Pick next faction
                    ✅If last faction Prevent deletion.
            ✅ 1. Basic Information
                ✅ id, name, color, discriptions, Profile Names(may be could be use for all 3 editor)
                ✅ ui 
            ✅ 2. Branch Management
                ✅ add and delete branch
                ✅ ui 
                ✅ branch card :
                    ✅ opened class card : id, name, discriptions
                    ✅ ui
            ✅ 3. Class Management
                ✅ add class
                ✅ class card : delete
                    ✅ opened class card : id, name, height, discriptions
        ✅ save
            ✅button light up if values changes
            ✅ Save → localStorage
    ✅ a "..." button similar to brower's "setting and more"
        ✅ dark mode
        ✅ export : 
            ✅ save unchane to loacalstorage and export loacalstorage
            ✅ json
                ✅ each as individul json
                ✅ murge all datas into 1 json for easyier ditrabution
            ✅ pdf
            ✅ image(jpeg,png)
        - load : so how to make the import to load all the datas (config, paramiters and values ) into local storage
            ✅ localstorage should have structur with empty values
                ✅ same structure as URL('../../data/', import.meta.url) but factions andscorces are empty, waiting for datas to loadin
            ✅ load all json data to localstorage
            ✅ display from localstorage
            1. 支援的匯入來源與格式
                - 合併單一 JSON（Bundle）：例如先前合併匯出的檔案，包含 metrics、factions、scores、systemConfig（以及可選的 manifest）。
                - 多檔批次匯入（Directory / 多選 JSON）：使用者一次選取多個 .json（或選取整個 data/ 資料夾），自動辨識 radar-manifest.json、metrics.json、system-config.json、factions/*.json 與 scores/*.json。
                - 單一體系 / 單一分數 / 單一指標檔：只匯入單一體系定義、單一體系分數，或單一指標設定，能併入目前工作區而非整包洗掉。
            2. 驗證與衝突處理（防呆）
                - 格式與欄位檢查：先驗證 JSON 語法與必要結構（例如 factions 需有 id 與 name、metrics 為陣列、數值型欄位避免 NaN），無效檔案給出明確錯誤提示而不破壞現有資料。
                - ID / 體系衝突策略：當匯入的體系 id 或指標 id 已存在於目前工作區時，要採用哪種預設行為（例如：詢問／選擇「覆寫既有」、「建立副本／重新命名」或「略過」），以及是否自動同步更新 activeProfiles、enabledMetrics 與 scoreOverrides 以免指向已不存在的 ID。
            3. 匯入模式與狀態同步
                - 整包覆蓋
                - 同步與重繪：寫入 localStorage（radar-workspace）並清理或驗證過期的使用者狀態（如 radar_widget_state_v4 中的無效 activeProfiles / editingProfileKey）後，更新介面與標題（含 systemConfig.title）。
                - 操作回饋：完成後顯示簡要摘要（例如匯入了幾個體系、指標或哪幾個檔案），並順手收起 ⋯ 選單。
- allow user to drag to adjust the size of eahc window/card
- setting page
    - title
    - limits
    

# Bugs
change branch card dont trigger "unsave change" and woulnt enable save button and cant save
3d mode dont have a light mode background
only export metrics.json correctly and 2 empty folder "factions" and "scores", files too lage takes too long to download and connectionlost.

# Road Map
allow user to drag to adjust the size of eahc window/card
3d mode dont have a light mode background
find a way to make 3d comparison easyer, may be mix the color of overlap sections e.g. wearwolf is red and mage is blue overlap part is purpel
create mortal_human 凡人 faction
determin "height"

1. **只支援完整工作區匯入（整包覆蓋）**
   * **合併單一 JSON**（如 `radar-bundle.json` 或含 `factions`、`scores`、`metrics`、`systemConfig` 的檔案）。
   * **多檔 / 資料夾批次匯入**（一次選多個 `.json`，自動辨識 `radar-manifest.json`、`metrics.json`、`system-config.json`、`factions/*.json` 與 `scores/*.json`）。
   * 若使用者誤選單一體系、單一分數或單一指標檔，直接提示「目前僅支援完整工作區或合併 JSON 匯入」並略過，不異動現有資料。
2. **確認與防呆**
   * **整包覆蓋確認**：解析並驗證通過後，跳出 `confirm` 顯示「將匯入 X 個體系、Y 個主指標，這會覆蓋目前工作區，是否繼續？」，確認後才寫入 `radar-workspace`。
   * **ID 衝突處理**：同一次匯入的多檔中若出現重複的體系或指標 ID，跳出提示讓使用者處理（或擋下並列出重複 ID）。
    - 格式與欄位檢查：先驗證 JSON 語法與必要結構（例如 factions 需有 id 與 name、metrics 為陣列、數值型欄位避免 NaN），無效檔案給出明確錯誤提示而不破壞現有資料。
3. **狀態同步**
   * 覆蓋寫入 `radar-workspace` 後重載頁面，讓 `loadSavedState` 自動過濾已不存在的 `activeProfiles` / `enabledMetrics` / `scoreOverrides`，並同步更新標題與圖表。
   - 操作回饋：完成後顯示簡要摘要（例如匯入了幾個體系、指標或哪幾個檔案），並順手收起 ⋯ 選單。
- test load features
- orginize main.js
- user manue
- link to personal page
    - set up onto git page

# Structur

system-config.json{
  "version": 設定檔版本號，方便日後資料結構升級與相容性檢查,
  "limits": {系統數值與操作限制
    "maxSelectedProfiles":  雷達圖上同時最多可選擇比較的體系／分支／階位組合數量,
    "minActiveMetrics":     雷達圖最少需保留的啟用維度數量（至少 3 軸才能構成多邊形）,
    "scoreMin":             單項指標分數的預設最小值,
    "scoreMax":             單項指標分數的常規上限（超過此值可視為「超界／破表」）,
    "scoreStep":            編輯器調整分數滑桿時的最小步進單位
    "classHeightMin":       體系職業／階級「高度（強度層級）」的最小值,
    "classHeightMax":       體系職業／階級「高度（強度層級）」的常規最大值,
    "classHeightStep":      編輯器調整階級高度滑桿時的步進單位
  },

  "defaults": {預設載入與計算模式設定
    "activeFactionProfiles": {初始預設選中的體系及分支／階位
      "mage-order": {
        "branchId": "astral-fate",
        "classId": "mage-witch"
      }
    },
    "subMetricCalculation": "weighted", // 次級指標彙整為主指標的方式（weighted: 加權平均 / average: 算術平均 / manual: 獨立手動）
    "classHeightMode": "display"        // 階級高度的呈現模式（display: 僅作為標籤與戰術資訊顯示 / scale: 依高度比例縮放數值）
  }
}


different branch will effect differnt metrics valuse

data/
├── system-config.json     # 系統設定
├── radar-manifest.json    # 雷達資料入口（指向指標、體系定義與分數檔）
├── metrics.json           # 6 大主指標與 24 個次級指標
├── factions/              # 體系名稱、階級與分支定義
└── scores/                # 各體系分支下各階位的主指標與子指標分數

分數檔結構為 `branches.<分支 ID>.classes.<階位 ID>.metrics`，比較選項以「體系／分支／階位」為單位。體系定義可用 `ProfileNames` 為分數檔中未直接對應階位 ID 的比較項提供顯示名稱。V2 會從 `radar-manifest.json` 載入其餘 JSON；請透過本機網站伺服器開啟 `V2/index.html`，避免瀏覽器封鎖 `file://` 的資料請求。


# full reset
localStorage.clear();
location.reload();


## References

https://share.gemini.google/fmeM8CuUrXYw

魔法師戰力 : https://share.gemini.google/biXaa5mR7Iak 

傳統煉金術士 : https://share.gemini.google/1Ub8tedPrNbp 

傳統魔導學士 : https://share.gemini.google/eO3qjgbNq6Vx 

主流煉金術士 : https://share.gemini.google/k0pushpbYYFP 

主流魔導學士 : https://share.gemini.google/KbGprraQfS2Z 

海族：https://share.gemini.google/BYefJxdLxEGO 

血族：https://share.gemini.google/gLOS98QwJICp 

狼人：https://share.gemini.google/hY8Zi8DB6NlF 

神話異種 : https://share.gemini.google/ShCvdF0c8nF4 
