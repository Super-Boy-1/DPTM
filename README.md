# 靈骨塔塔位管理系統 — 個人介面設計（劉振銘）

系統分析與設計・資管 3A 第 06 組

## 線上預覽
- 入口（設計系統總覽）：https://____.vercel.app/
- 01 塔位登記精靈：/register.html
- 02 樓層塔位平面圖：/plan.html
- 03 會員治理：/members.html

## 個人負責頁面（3 頁）
| 頁面 | 對應 SRS | 設計重點 |
|---|---|---|
| register.html | 使用案例「登記家人塔位」、循序圖訊息 4 | 四步驟精靈、三重防呆、狀態機同步 |
| plan.html | 類別圖「靈骨塔 1..* 塔位」 | 空間視覺化、狀態左色條、系統日誌 |
| members.html | Enum「帳號狀態：啟用/停用/鎖定」 | 事件委託、身分證檢核碼驗證 |

## 檔案結構
assets/design.css — 設計系統（色彩／元件）
assets/app.js     — 共用佈局殼＋資料層

## AI 工具使用說明
見 docs/AI-usage.md