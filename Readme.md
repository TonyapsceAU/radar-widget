## Road Map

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


- refector use json to store values
    - 3d (hight as life level)
    - add multy layer METRICS
- editor
    - edit values (slider)
    - edit "METRICS"
        - add and remove "METRICS" ,(allow more than 7 axis)
        - re-name
        - discriptions
    - add and remove factions




# Features
- json
    ✅ create
        ✅ system configs : system settings
        ✅ radar configs : factions, classes , metrics and sub-metrics
        ✅ datas : datas
    - implement json format
- radar 
    ✅ basic display
        ✅ intail
            ✅ point and show
            ✅ detail intail
        ✅ compares
            ✅ factions
            ✅ metrics
    - sub radar
    - 3d 
- editor
    - edit values (slider)
    - edit "METRICS"
        - add and remove "METRICS" ,(allow more than 7 axis)
        - re-name
        - discriptions
    - add and remove factions



system-config.json{
  "version": 設定檔版本號，方便日後資料結構升級與相容性檢查,

  
  "limits": {系統數值與操作限制
    "maxSelectedFactions":  雷達圖上同時最多可選擇比較的勢力數量,
    "minActiveMetrics":     雷達圖最少需保留的啟用維度數量（至少 3 軸才能構成多邊形）,
    "scoreMin":             單項指標分數的預設最小值,
    "scoreMax":             單項指標分數的常規上限（超過此值可視為「超界／破表」）,
    "scoreStep":            編輯器調整分數滑桿時的最小步進單位
    "classHeightMin":       勢力職業／階級「高度（強度層級）」的最小值,
    "classHeightMax":       勢力職業／階級「高度（強度層級）」的常規最大值,
    "classHeightStep":      編輯器調整階級高度滑桿時的步進單位
  },

  "defaults": {預設載入與計算模式設定
    "activeFactionClasses": {初始預設選中的勢力 ID 及其對應顯示的職業／階級 ID
      "mage-order": "apprentice",       // 高階魔法勢力 -> 預設顯示「學徒」
      "wolverine-clan": "cub-blooded"   // 狼人勢力 -> 預設顯示「初醒狼裔」
    },
    "subMetricCalculation": "weighted", // 次級指標彙整為主指標的方式（weighted: 加權平均 / average: 算術平均 / manual: 獨立手動）
    "classHeightMode": "display"        // 階級高度的呈現模式（display: 僅作為標籤與戰術資訊顯示 / scale: 依高度比例縮放數值）
  }
}


different branch will effect differnt metrics valuse


data/
├── system-config.json     # 系統設定
├── radar-config.json      # 雷達設定入口（指向 metrics.json 與各勢力檔）
├── metrics.json           # 6 大主指標與 24 個次級指標
├── datas.json             # 實際數值資料
└── factions/
    ├── mage-order.json          # 魔法師
    ├── alchemy-arcanotech.json  # 鍊金／魔導
    ├── werewolf-pack.json       # 狼人
    ├── blood-clan.json          # 血族
    └── aberrant-sea-clan.json   # 畸變海族