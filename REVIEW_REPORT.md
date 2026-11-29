# REVIEW_REPORT — Hội đồng phản biện trước buổi báo cáo 01/12/2026

Ngày lập: 27/11/2026. Phạm vi: **Project A** = `WebKhoaLuan/KLCN_284_WEB` (React + Express + ml-service); **Project B** = `LichTrinhTuDong` (Flask + PostgreSQL + pipeline E02/E10) cùng `stocktrain_mcp` (MCP server, bundle 5 mô hình).

## 0. Thông tin đề tài (suy ra từ code, cần nhóm xác nhận và sửa)

| Mục | Suy ra |
|---|---|
| Đề tài | **PHÁT TRIỂN MÔ HÌNH HỌC MÁY DỰ BÁO LỢI NHUẬN CỔ PHIẾU** (tên do nhóm xác nhận). Web dự báo cổ phiếu Việt Nam (VNM, VCB, FPT, HPG, SSI) kèm chatbot "Alpha AI", paper trading, watchlist, chỉ báo kỹ thuật, rủi ro/biến động |
| Bài toán | E02: dự báo **lợi suất thô 5 phiên**. E10: dự báo **độ biến động 5 phiên** (HAR-OLS, mặc định tắt, trạng thái `dev_pass_unconfirmed`) |
| Mô hình | LinearRegression, RandomForest, XGBoost, SVR, LSTM (25 artifact = 5 mã × 5 mô hình), seed 42, walk-forward 3 fold, `trained_until` 2025-08-19 |
| Stack | React 18/Vite/Tailwind/Recharts → Express :4000 (gateway) → Flask + PostgreSQL :5001 (auth, dữ liệu) và MCP :8000; FastAPI LSTM `ml-service` (legacy, không có model) |
| Deploy | Chưa có bằng chứng deploy cloud. A chạy local; B chạy local Windows + Task Scheduler; `stocktrain_mcp` có Dockerfile/render.yaml |

**Phương pháp:** 3 giảng viên chạy như 3 subagent độc lập, chỉ đọc. Đã chạy: `npm test` backend A (102 pass), frontend A (219 pass) và `vite build`; `tests_auth` B (115 pass, SQLite in-memory); probe `predict_bundle.py` trên dữ liệu tổng hợp. **Chưa kiểm chứng:** chạy app đầy đủ và gọi endpoint có đăng nhập, DB sống (index, constraint, EXPLAIN), giao diện responsive/máy chiếu, XSS, code huấn luyện (không có trong repo).

---

## 1. Giảng viên 1 — Học máy & Khoa học dữ liệu

### 1.1 Điểm mạnh
- Trung thực: `manifest.json` ghi R² nhiều trường hợp âm, "không phải khuyến nghị đầu tư".
- Chọn lợi suất 5 phiên thay vì giá tuyệt đối. Mỗi artifact có `config.json` (seed, library_versions, data_fingerprint, mean/std feature train). Scaler lưu cùng model, có `roundtrip_test.csv` (25 dòng, sai khác ≈ 0).
- Chạy thử: dự báo tất định; giống nhau giữa 2 venv (sai khác < 0.01 điểm %); bất biến theo đơn vị giá (×1000 hoặc ÷1000).
- Cảnh báo ngoài phân phối |z|>4 (`predict_bundle.py:183-193`), cảnh báo dữ liệu cũ (`:161-163`), guard `|ret|≥1` (`model_service.py:113`). Có `performance.py` đo hiệu suất live.

### 1.2 Bảng vấn đề

| Mã | Dự án | Mô tả | Bằng chứng | Mức | Ảnh hưởng | Cách sửa | Thời gian |
|---|---|---|---|---|---|---|---|
| ML-01 | B | Không có baseline (naive=0, mean lịch sử, lợi suất 5 phiên trước, MA5). R² âm mà thiếu mốc so sánh | `metrics.json` chỉ có `folds`, `mean`; grep "baseline/naive" trong `app/`, `stocktrain_e02/`, `stocktrain_mcp/*.py` không có | High | Gần như chắc chắn bị hỏi | Tính baseline trên 3 fold có sẵn, lập bảng 25 model vs baseline (ΔRMSE, DM-test nếu kịp). Không retrain | 0.5–1 ngày |
| ML-02 | B | 25 model đều R² test trung bình âm; DirAcc ≈ 41–56%; IC ≈ 0. Tốt nhất ≈ −0.03 (VNM/LR), tệ nhất −0.355 (VCB/XGB) | `metrics.json` của 25 artifact; `manifest.json` reliability_notice | High | Nếu trình bày "mô hình hiệu quả" sẽ mâu thuẫn với dữ liệu của chính bundle | Đổi khung: "kết quả âm tính trung thực + phân tích"; thêm bảng 25 model + baseline; kiểm định DirAcc so với 50% | 0.5 ngày (gộp ML-01) |
| ML-03 | B→A | Nhãn UP/DOWN/HOLD dựa phân vị theo model, không theo dấu lợi suất: dự báo +0.3% vẫn có thể "DOWN", VNM có `threshold_buy` âm vẫn "UP". UI hiển thị "Tăng/Giảm" | `predict_bundle.py:240-247`; `config.json` (SSI RF sell=+0.58%; FPT LR sell=+0.39%; VNM LR buy=−0.01%); `E02PredictionPanel.jsx:8` | High | Có thể bị bắt lỗi ngay trên demo | Không retrain. Đổi chú thích UI ("cao/thấp so với phân phối dự báo lịch sử của model") và hiển thị riêng dấu của `predicted_return` | 0.5 ngày |
| ML-04 | B | Không có code huấn luyện trong repo: không kiểm chứng được scaler fit trên train hay toàn bộ, purge/embargo cho nhãn 5 phiên chồng lấn, early-stopping trên val hay test | Glob `*.ipynb`/`*train*.py` ngoài `.venv` không có; grep `purge\|embargo` không có; `config.json` chỉ có `refit_all_data:false`, `n_train_rows:1428` | High | Không có gì để mở khi hội đồng hỏi về leakage | Copy notebook Colab vào repo; nêu 3 điểm: scaler fit theo train từng fold, khoảng cách train–val/test, test chạm 1 lần. Nếu không có gap thì ghi vào hạn chế | 0.5 ngày |
| ML-04b | B | **Cập nhật sau khi đọc notebook** `Downloads/train/StockTrain_E00_E10_FULL_MERGED_20261107_v2.ipynb` (141 cell, trùng SHA-256 với bản trong `KLCN284_StockTrain_package/research/notebooks`). Ở mức code **không thấy leakage**: nhãn `Close[t+H]/Close[t]−1`; RobustScaler và chọn feature bằng Mutual Information chỉ fit trên Train (dòng ~948, ~2935); walk-forward expanding window có purge = horizon; Fold 4 khóa làm holdout; seed 42. Baseline: có R²_OS = 1 − SSE_model/SSE_mean_train (dòng ~3560) và block-bootstrap, nhưng **chưa có bảng riêng cho naive=0 và lợi suất 5 phiên trước**. Notebook tự ghi: hyperparameter E00–E08 chọn từ main split (có thể hơi lạc quan), E01 chưa từng chạy, E04 nhiễm OHLCV (không trích), Sharpe/Alpha kiểu `legacy` có look-ahead (chỉ trích `next_day`). Mới đọc cấu trúc và các cell chính, **chưa chạy lại trên Colab/dữ liệu thật** | Cell 1 và dòng ~948, 2935, 3560, 1690–1710 của bản trích code | Medium (giảm từ High) | Có bằng chứng để trả lời câu hỏi leakage | Đưa notebook vào repo; nêu các hạn chế notebook tự ghi trong luận văn | 0.25 ngày |
| ML-05 | A | Nhánh LSTM `ml-service` không có model (`models/`, `preprocessing/`, `data/` chỉ có `.gitkeep`). `ML_SERVICE_URL` và `MCP_URL` cùng cổng 8000. Mã ngoài 5 mã E02 rơi vào nhánh này và lỗi | `.gitkeep`; `backend/.env`; `predictionService.js:12-19`; `StockDetail.jsx:64`; probe: `GET :8000/health` trả JSON của MCP, `POST :8000/predict` → 401, `/api/health` báo `modelReady:false` | High | Báo cáo mô tả LSTM/FastAPI sẽ mâu thuẫn với hệ thống chạy thật | Chọn: (a) ghi `ml-service` là phiên bản cũ đã được E02 thay thế, hoặc (b) chặn dự báo cho mã ngoài 5 mã, hiển thị "chưa hỗ trợ". Sửa README | 0.5 ngày |
| ML-06 | A | Suy diễn đệ quy `ml-service`: gán O=H=L=C, volume cố định, `bdate_range` bỏ qua ngày lễ, không có khoảng tin cậy; script train mẫu không seed, không metric | `prediction_service.py:106,114-128,146`; `train_reference.py:179-183,206-214` | Medium | Chỉ nguy hiểm nếu đưa vào báo cáo như đóng góp | Ghi "code tham chiếu, chưa train, deprecated" | 0.25 ngày |
| ML-07 | B | Không có khoảng tin cậy; chỉ có `signal_strength` và consensus. Probe "vol 6%/ngày": LSTM −5.74% trong khi LR/RF/XGB +1.6~+2.6% | `server.py:123-142`; `predict_bundle.py:248-249` | Medium | Câu hỏi "độ tin cậy?" | Hiển thị ±RMSE test (≈ 2.7–4.8%) hoặc độ rộng min–max giữa 5 model; ghi rõ là sai số lịch sử, không phải CI thống kê | 0.5 ngày |
| ML-08 | B | Input ngoài phân phối chỉ cảnh báo, không chặn. Probe "giá +50%": vẫn ra 5 dự báo kèm warning; MCP `custom_prices` không có guard | `predict_bundle.py:186-193`; `server.py:100-120` | Medium | Chat AI có thể trích dự báo mà bỏ warning | Thêm cờ `reliability:"low"` khi có warning OOD và buộc composer in kèm; thêm test | 0.25 ngày |
| ML-09 | B | Volume=0 hoặc giá phẳng sinh NaN (`OBV_z`, `BB_pband`) nhưng báo sai nguyên nhân "Không đủ số dòng lịch sử"; 60 dòng thì LR/RF/XGB/SVR vẫn ra số, LSTM trả None | Probe "volume=0", "flat price"; `predict_bundle.py:165-174` | Low | Chỉ lộ khi demo dữ liệu biên | Sửa chuỗi cảnh báo hoặc ghi vào hạn chế | 0.25 ngày |
| ML-10 | B | Train bằng CSV Colab 2019–2025, suy luận dùng KBS/vnstock. G2b chỉ chứng minh khớp 109 phiên/mã (2026-04→09); báo cáo audit tự ghi chưa chứng minh raw/adjusted. Cổ tức/chia tách có thể làm lệch feature | `G2b_E10_Overlap_Audit_20261021_143737.md` mục "Giới hạn"; `G2a_...md` | Medium | Câu hỏi nguồn dữ liệu, điều chỉnh giá | Viết đoạn nêu nguồn và giới hạn; quét ngày |logret|>10% trong DB (chỉ đọc) | 0.5 ngày |
| ML-11 | B | Chưa dùng ~1 năm dữ liệu sau 2025-08-19 làm out-of-sample thật; `performance.py` có `MIN_SAMPLES=5` (R² trên 5 mẫu chồng lấn là vô nghĩa) | `config.json: trained_until`; `performance.py:36,143-153` | Medium (cơ hội) | Điểm cộng lớn nếu có | Chạy 5 mã × 5 model trên 2025-09→2026-11 cùng baseline; nâng `MIN_SAMPLES` ≥ 30 | 1 ngày (gộp ML-01) |
| ML-12 | B | Bundle ghi numpy 2.1.3/pandas 2.2.3, venv chạy hằng ngày là numpy 2.2.6/pandas 2.3.3 (kết quả vẫn khớp). `requirements.txt` của Flask không pin. Artifact E10 (`e10_har_artifact_v0.json`) không có trong checkout nên E10 không chạy được ở bản này | `config.json: library_versions`; `LichTrinhTuDong/requirements.txt`; `e10_service.py:36` | Low | Chỉ ảnh hưởng nếu bảo vệ E10 | `pip freeze` từ `.venv-1`; ghi E10 chưa bật | 0.25 ngày |
| ML-13 | B (MCP) | MCP `_validate` âm thầm loại nến OHLC lỗi và không có cổng giờ; pipeline DB báo lỗi và E10 có cổng 15:30. Hỏi chat giữa phiên có thể dùng nến chưa đóng (chưa kiểm chứng bằng chạy thật) | `data_provider.py:26-44`; `model_service.py:69-70`; `e10_input_policy.py:144-163` | Low–Medium | Kết quả MCP giữa phiên khác bản lưu 16:30 | Bỏ nến hôm nay nếu trước 15:30 hoặc ghi `as_of` | 0.25 ngày |

| ML-14 | B | **LSTM lệch cửa sổ 1 ngày giữa train và dự báo.** Lúc train mẫu là `X[i−60:i]` (kết thúc ngày `i−1`) với nhãn tại dòng `i`; lúc dự báo `predict_bundle.py` lấy `iloc[-look_back:]` (kết thúc hôm nay). Các mô hình 2D không bị. Roundtrip 25/25 PASS **không** phát hiện được lỗi này vì chỉ kiểm tra lưu/nạp model trên tập validation của pipeline (notebook dòng 6058), không đi qua `predict_bundle.py` | Notebook dòng ~967 (`X_sc[i - look_back:i]`, `y_sc[i]`); `predict_bundle.py:210` (bản cũ); notebook cell 1 phát hiện #2 | High | Dự báo LSTM trên web lệch với cách đánh giá trong báo cáo | **ĐÃ SỬA** (xem mục 5): `iloc[-look_back-1:-1]` + yêu cầu `look_back+1` dòng, ở cả hai bản `predict_bundle.py`. Không retrain | Đã xong |

### 1.3 Điểm tạm chấm: **5.5 / 10**
Cộng cho trung thực khoa học và hạ tầng tái lập (seed, hash bundle, parity, OOD, tất định). Trừ vì không có baseline (ML-01/02), không có code train để chứng minh không leakage (ML-04), nhãn dễ hiểu sai (ML-03), tài liệu A mâu thuẫn hệ thống thật (ML-05), chưa có out-of-sample (ML-11). Xử lý xong ML-01..05 và trình bày "kết quả âm tính trung thực" có thể lên khoảng 7/10.

### 1.4 Câu hỏi dự kiến
1. **Model có hơn random walk/baseline không?** Trả lời bằng bảng ML-01. Nếu không, nói thẳng: R² âm ở 25 model, DirAcc ~50%, IC ~0, phù hợp giả thuyết thị trường gần hiệu quả; giá trị đề tài nằm ở pipeline, đánh giá trung thực và hệ thống.
2. **Có leakage không? Scaler, split, nhãn chồng lấn?** Theo notebook (ML-04): scaler fit theo train từng fold, walk-forward 3 fold, `refit_all_data=False`. Nhãn H5 chồng lấn: nêu gap hoặc nhận là hạn chế.
3. **R² âm nghĩa là gì, sao vẫn triển khai?** Sai số lớn hơn dự báo bằng mean; triển khai để minh họa hệ thống, UI ghi "không phải khuyến nghị đầu tư", có đo hiệu suất live.
4. **Sao dự báo +0.3% lại ghi "Giảm"?** Nhãn dựa ngưỡng phân vị theo model (`predict_bundle.py:240-247`), đã đổi chú thích (ML-03).
5. **Khoảng tin cậy?** Không có CI thống kê; dùng RMSE test làm biên sai số, RMSE (~2.7–4.8%) lớn hơn nhiều so với lợi suất dự báo điển hình (<1.5%), tức tín hiệu nhỏ hơn nhiễu.
6. **Input lạ?** Trình bày probe: +50% → cảnh báo |z|>4; dữ liệu cũ 22 ngày → cảnh báo; 60 dòng → LSTM từ chối; volume=0 → từ chối. Thừa nhận MCP chỉ cảnh báo (ML-08).
7. **Nguồn dữ liệu, điều chỉnh giá, tái lập?** KBS qua vnstock lưu PostgreSQL; kiểm tra NaN/âm/OHLC/ngày tương lai; G2b khớp đoạn trùng; chưa xác minh điều chỉnh 2019–2025 (ML-10). Tái lập: seed 42, version thư viện, hash bundle, roundtrip 25/25.

---

## 2. Giảng viên 2 — Kỹ thuật phần mềm & Phát triển ứng dụng

### 2.1 Điểm mạnh
- Gateway rõ: Express chỉ hỏi Flask `/api/auth/me`, Flask quyết định phân quyền (`backend/middleware/requireAuth.js`).
- Bảo mật tốt hơn mặt bằng khóa luận: CORS cấm `*` khi có credentials (`backend/config.js:7-9`, `app/__init__.py:12-17`), header CSRF, rate limit đăng nhập/đăng ký, default-deny, secret từ env, `@admin_required`.
- **Secret không bị commit ở A**: `git ls-files` chỉ có `.env*.example`, `git log --all -- backend/.env` rỗng.
- Validate input và error handler thống nhất `{error:{code,message}}`. Test xanh: A backend 102, A frontend 219 (+ `vite build` 13.7s), B `tests_auth` 115. Model không load lại mỗi request. Có `/health` ở 4 service; MCP có Dockerfile, `healthCheckPath`.

### 2.2 Bảng vấn đề

| Mã | Dự án | Mô tả | Bằng chứng | Mức | Ảnh hưởng | Cách sửa | Thời gian |
|---|---|---|---|---|---|---|---|
| SE-01 | B | Mã nguồn B không nằm trong repo riêng: `git ls-files` ở `LichTrinhTuDong` và `stocktrain_mcp` đều 0 file; git root là `C:/Users/ACER`; `git status` hiện hàng loạt file `Downloads/Ktra` bị xóa | `git rev-parse --show-toplevel` = `C:/Users/ACER` | High | Hỏi "repo ở đâu, lịch sử commit" thì B không có; mất máy là mất backend | `git init` riêng từng thư mục, `.gitignore` (`.venv*`, `.env*` trừ `.example`, `__pycache__`, `fetch_log_*`, `*.dump`, `rr_*.json`, `_bak_*`); push GitHub private. **Cần bạn duyệt** | 1–2 giờ |
| SE-02 | A | README không đủ để chạy lại: tiêu đề rỗng, đường dẫn máy cá nhân `E:\New folder\...`, hướng dẫn copy model Colab trong khi `ml-service/models` rỗng, không nói Flask 5001 + PostgreSQL là bắt buộc | `README.md:1-50`; `routes/index.js:20-27` | High | Giảng viên clone về chỉ thấy 401 | Viết lại README: sơ đồ 4 service/cổng, thứ tự khởi động (Postgres → Flask B → Express → Vite), biến `.env`, seed admin (`scripts/seed_auth.py`), tài khoản demo, ghi ml-service là legacy | 2–3 giờ |
| SE-03 | B | `run.py` chạy `debug=True` trên `host="0.0.0.0"` (Werkzeug debugger = thực thi mã từ xa trong Wi-Fi hội trường) | `run.py:6` | High nếu chạy / Medium nếu chỉ dùng `secure_app` | Hội đồng bảo mật bắt ngay | `debug=os.getenv("FLASK_DEBUG")=="1"`, host mặc định `127.0.0.1`; README ghi chỉ chạy `secure_app.py` qua waitress | 10 phút |
| SE-04 | B | `requirements.txt` không pin, thiếu waitress (dùng ở `AUTH_README.md:40`), pytest, vnstock, xgboost, sklearn; Python 3.13 (Dockerfile) vs "3.11 recommended" (e02) | `requirements.txt`; `stocktrain_mcp/requirements.txt:11` | Medium | Cài mới có thể lỗi | `pip freeze` từ `.venv-1` → `requirements.lock.txt`, thêm waitress, pin vnstock, thống nhất phiên bản Python | 1 giờ |
| SE-05 | B | Token MCP truyền qua query `?key=`; `uvicorn.run(... forwarded_allow_ips="*")` | `server.py:346-354,389`; README mục "URL kết nối" | Medium | Rò token nếu URL/ảnh slide lộ | Ưu tiên `Authorization: Bearer`; giới hạn `forwarded_allow_ips`; đổi token sau demo nếu URL từng hiện trên slide | 30 phút |
| SE-06 | A | FastAPI `ml-service` mở CORS `*` và `POST /model/reload` không xác thực; không có test Python | `ml-service/main.py:25,50-52` | Medium | Câu hỏi "endpoint ML không auth" | Bind `127.0.0.1`, CORS theo origin backend, hoặc ghi "không bật khi demo" | 30 phút |
| SE-07 | A | `GET /stocks/:symbol/prediction` vẫn gọi ml-service LSTM (`source:'lstm-model'`) nhưng `models/` rỗng → 503; UI có cả `PredictionPanel` và `E02PredictionPanel` | `predictionService.js:19`; `main.py:46`; `.env` ghi legacy not required | Medium | Bấm mã ngoài 5 mã → lỗi; "model của em là gì?" | Gộp xử lý cùng ML-05 | 2–3 giờ |
| SE-08 | A | Chưa sẵn sàng production: không Dockerfile; SPA gọi `/api` tương đối cần reverse proxy cùng origin; `trust proxy` chỉ `loopback`; `AUTH_COOKIE_SECURE` mặc định false; bundle JS 858 kB | `vite.config.js`; `server.js:12`; build output | Medium | "Đã deploy chưa?" → hiện là chưa | Chốt phương án: demo local + video dự phòng (khuyến nghị), hoặc Dockerfile + Express phục vụ static; thêm `manualChunks` | 3–6 giờ nếu deploy |
| SE-09 | B | `stocktrain_e02/tests/` thiếu `__init__.py` → `unittest discover` lỗi; pytest không có trong venv. Test pipeline dự báo (4 file) **chưa kiểm chứng** pass. Không CI | `ImportError: Start directory is not importable`; `No module named pytest` | Medium | Không chứng minh được test phần cốt lõi | Thêm `__init__.py` hoặc cài pytest, chạy `pytest stocktrain_e02/tests tests_auth`, đưa kết quả vào phụ lục | 1 giờ |
| SE-10 | B | Thư mục làm việc lẫn tạp vật: dump DB, `rr_*.json`, 40+ `fetch_log_*.txt`, `_bak_*`, `_g4b_tmp`; `bundle_v1_profit_export_only_NEW` lặp hai nơi | `ls` thư mục gốc B | Low (Medium nếu nộp nguyên thư mục) | Trừ điểm trình bày; dump/log có thể lộ dữ liệu | Dọn vào `_archive/` ngoài repo, không nộp dump/log | 30 phút |
| SE-11 | A | Dư thừa: `flaskForward.test.js` có ở cả backend và frontend, fixtures `rr_*.json` lặp, `sha_backend_before.txt`, `node_modules` + `package-lock.json` ở gốc repo, `.freebuff/project-id` bị commit | `git ls-files` | Low | Repo thiếu gọn | Xóa bản trùng, `.freebuff` vào `.gitignore` | 30 phút |
| SE-12 | A | Log chỉ `console.log`, không request-id/mức log; không graceful shutdown/`unhandledRejection`; không rate limit ở Express (chỉ Flask) | `server.js:16-20,24-27` | Low | "Có chống spam chat/LLM không?" | `express-rate-limit` cho `/api/chat` và `/risk/*` | 1 giờ |
| SE-13 | B | MCP trên Render free "ngủ" (chậm 30–60s); lịch chạy phụ thuộc Task Scheduler và máy cá nhân | README `stocktrain_mcp` mục "Cách 2"; `config.chatDeadlineMs: 75000` | Medium | Demo trực tiếp có thể đứng vài chục giây | Gọi `/health` làm nóng 5–10 phút trước giờ báo cáo; chuẩn bị video | 15 phút |

Không nêu vì thiếu bằng chứng: SQL injection/XSS (không thấy SQL nối chuỗi trong route đã đọc; chưa quét `dangerouslySetInnerHTML`), responsive/biểu đồ (**chưa kiểm chứng**), hiệu năng khi tải lớn.

### 2.3 Smoke test tối thiểu
1. `GET :5001/api/health` và `GET :4000/api/health` → 200.
2. `GET :4000/api/e02/prices?symbol=FPT` không cookie → 401.
3. Đăng nhập → `GET /api/e02/predictions/latest?symbol=FPT` → 200 (kiểm tra đơn vị giá).
4. `GET /api/stocks/FPT/prediction?days=0` → 400 `INVALID_DAYS`.
5. `POST /api/watchlist` thiếu `X-Requested-With` → bị chặn.
6. `GET :8000/health` → 200; `/mcp` không token → 401.
7. `npm test` (A) + `python -m unittest discover -s tests_auth -t .` (B).

### 2.4 Điểm tạm chấm
**A: 7.5/10. B: 7/10. Tổng thể ≈ 7.5/10.** Lên 8.0–8.5 nếu xong SE-01, 02, 03, 04, 09 (≈ 1 ngày). Trừ vì README không chạy lại được, LSTM legacy không còn model, B không có git riêng, `debug=True`, requirements không pin.

### 2.5 Câu hỏi dự kiến
1. **Mô hình là gì, độ tin cậy?** LR/RF/XGB/SVR (+LSTM) lợi suất 5 phiên cho 5 mã; backtest MAE/RMSE/R²/IC/DirAcc; có `reliability_notice` và `disclaimer`.
2. **Sao có cả Express, Flask, FastAPI?** Express là gateway; Flask giữ auth và dữ liệu PostgreSQL; FastAPI/LSTM là bản thử nghiệm cũ. Nêu mặt trái: thêm một hop, nhiều thành phần.
3. **Bảo mật đăng nhập?** Một nơi quyết định (Flask), cookie JWT, CSRF header, rate limit, CORS whitelist, secret từ env, `.env` không commit. Cache session ≤ 5s nên khóa tài khoản có độ trễ tối đa 5s.
4. **Model load một lần?** FastAPI load ở `lifespan`, MCP warm-up, E02 đọc dự báo tính sẵn từ DB.
5. **Nguồn vnstock lỗi?** MCP fallback Postgres → vnstock → cache CSV, kèm `warnings`; backend phân loại lỗi upstream và không lộ nội dung gốc.
6. **Kiểm thử?** 102 + 219 + 115 test xanh, SQLite in-memory không đụng DB thật. Thành thật: chưa có test ml-service, CI, E2E.
7. **Đã deploy chưa, người khác cài lại được không?** Hiện chạy local; MCP có Docker/Render; cần README chuẩn (SE-02) và video dự phòng; hướng phát triển: Docker Compose, CI, HTTPS + cookie Secure.

---

## 3. Giảng viên 3 — Cơ sở dữ liệu

Chưa kiểm chứng trên DB sống: index thật, constraint thật của bảng E02, thời gian truy vấn. File DDL gốc `CoPhieu_KLCN.sql` không có trong thư mục nào tìm được.

### 3.1 Điểm mạnh
- Lưu dự báo truy vết tốt: `stocktrain_prediction_meta` giữ `source_sha256`, `bundle_sha256`, `experiment_id`, `trained_until`, `warnings` (`migration_additive.sql:2-13`); `mo_hinh_ml` giữ `sieu_tham_so` JSONB, `hat_giong`, mốc train/val/test (`app/models.py:106-125`).
- `du_doan_bien_dong` chặt: NUMERIC(20,12), UNIQUE 6 cột, CHECK, FK `ON DELETE RESTRICT`, index khớp truy vấn (`migration_e10_additive.sql:2-33`; `e10_repository.py:57-66`).
- Lưu bất biến và idempotent: `ON CONFLICT DO NOTHING`, trả `conflict` thay vì UPDATE (`e10_repository.py:47-49,229-259`); E02 dùng `pg_advisory_xact_lock` + `FOR UPDATE` (`repository.py:25,47-55`), từ chối ghi đè khi nguồn đổi (`:61-62`). Một transaction mỗi mã, rollback khi lỗi (`:82-94`).
- `migrate_e10.py` mặc định dry-run (DDL rồi ROLLBACK), so catalog trước/sau, `--execute` đòi xác nhận backup (`:126-169`). `timestamptz` cho `ngay_tao`; `gia_co_phieu` Numeric(18,4) UNIQUE (`models.py:67-77`). Truy vấn tham số hóa, có LIMIT, không thấy N+1.
- Bằng chứng chạy thật: `G5_evidence/G5_DB_evidence_20261026_113708.json` (PostgreSQL 18.6; mất kết nối → 503 `database_unavailable`; thiếu bảng → 200 `E10_TABLE_NOT_FOUND`); `migrate_e10_dryrun.txt` "PASS".

### 3.2 Bảng vấn đề

| Mã | Dự án | Mô tả | Bằng chứng | Mức | Ảnh hưởng | Cách sửa | Thời gian |
|---|---|---|---|---|---|---|---|
| DB-01 | A | `backend/db/schema.sql` (11 bảng) là mã chết: Express không có driver DB; watchlist/alerts/lệnh giả lập nằm trong RAM, mất khi restart; dữ liệu mẫu sinh ngẫu nhiên (`MARKET_DATA_PROVIDER` mặc định `sample`) | `schema.sql:1-11`; `config.js:22,30`; `flaskForward.js:5`; `portfolioService.js:21`; README dòng 16 | High | "DB của em là cái nào?" | Ghi rõ: schema.sql là thiết kế mở rộng chưa nối (hoặc chỉ **move** sang `docs/`, không xóa); báo cáo lấy DB B làm chính thức | 30 phút |
| DB-02 | A | Nếu trình bày schema A: `predictions` thiếu model_version/tham số/horizon, `target_date` không UNIQUE, FK không `ON DELETE`, không index phụ, không migration | `schema.sql:3,4,7` | Medium | Chỉ khi bị chấm schema A | Ghi trong báo cáo là thiết kế dự phòng | 20 phút |
| DB-03 | B | Không dựng lại DB từ đầu bằng repo: thiếu DDL nền (`CoPhieu_KLCN.sql`, enum, 11 bảng, index); migration tham chiếu bảng có sẵn; không có thư mục `migrations/` dù dùng Flask-Migrate; seed data ngoài repo | Glob `CoPhieu_KLCN*` rỗng; `models.py:6-9`; dòng đầu `migration_additive.sql` | High | "Khôi phục trên máy mới thế nào?" | `pg_dump --schema-only klcn284` (chỉ đọc) → `schema_baseline.sql`; viết `RESTORE.md` (DB → baseline → additive → e10 additive → seed); thử trên `klcn284_restore_test` | 2–3 giờ |
| DB-04 | B | Migration không đồng nhất: `migration_additive.sql` chỉ `IF NOT EXISTS`, không kiểm drift; `migrate.py` chạy thẳng, không dry-run/xác nhận backup; không có bảng `schema_migrations` | `migrate.py:6-19` vs `migrate_e10.py:126-169` | Medium | "Migration idempotent không?" | Thêm cảnh báo backup vào `migrate.py`; ghi hạn chế | 1–2 giờ |
| DB-05 | B | `du_doan` có thể thiếu UNIQUE (mô hình, mã, ngày dự đoán, horizon); duy nhất chỉ được bảo vệ ở tầng ứng dụng (advisory lock). Trạng thái thật trên DB: **chưa kiểm chứng** | `models.py:144-156` (không `__table_args__`) vs `:67,83,161`; `repository.py:25-55` | Medium | "Đảm bảo không trùng bằng cách nào?" | Truy vấn đọc `pg_constraint`; nếu thiếu và không trùng → `CREATE UNIQUE INDEX CONCURRENTLY` sau backup; nếu có trùng chỉ ghi nhận, không xóa | 1 giờ |
| DB-06 | B | `du_doan` thiếu CHECK (`so_ngay_du_bao`, `ngay_muc_tieu >= ngay_du_doan`); ngày mục tiêu không trừ ngày lễ (có cờ `target_date_estimated`) | `models.py:144-156`; `repository.py:12-14`; `migration_additive.sql:10` | Low | "Ngày mục tiêu có đúng không?" | Ghi vào hạn chế; nếu thêm CHECK dùng `NOT VALID` rồi `VALIDATE` | 30 phút |
| DB-07 | B | `du_doan_bien_dong` ép `ten_mo_hinh='HAR_OLS'`, `so_phien_du_bao=5` | `migration_e10_additive.sql:25-30` | Low | "Thêm mô hình khác?" | Nêu là chủ ý | 10 phút |
| DB-08 | B | Không connection pool: mỗi request mở `psycopg2.connect` mới; `risk_return_api` mở nhiều kết nối/request; SQLAlchemy chưa có `pool_pre_ping`/`pool_recycle`; không retry | `config.py:48-50`; `api.py:16,30,49,106,133`; `risk_return_api.py:94,103`; grep `pool_` trong `app/` rỗng | Medium | "100 người truy cập đồng thời?" | `SQLALCHEMY_ENGINE_OPTIONS={'pool_pre_ping':True,'pool_recycle':1800}`; ghi hạn chế/hướng phát triển `psycopg2.pool` | 30 phút |
| DB-09 | B | `upsert_prices` dùng `DO UPDATE` ghi đè giá lịch sử trong khi dự báo đã công bố bất biến → khi nguồn đổi giá, mã đó bị chặn mà không có quy trình thủ công | `fetch_stock_data.py:46-60`; `repository.py:58-62` | Medium | "Nguồn đổi giá quá khứ thì dự báo cũ ra sao?" | Viết 3 dòng chính sách "immutable + conflict" và chuẩn bị log ví dụ | 30 phút |
| DB-10 | B | Chưa chứng minh nhất quán DB với dữ liệu train (số phiên, khoảng ngày, đơn vị giá); A có cờ đơn vị giá `config.js:20` | `backfill_history.py:1,13`; `config.py:19`; `repository.py:43-45`; `config.js:20-21` | Medium | "Dữ liệu train có trùng dữ liệu hiển thị không?" | Truy vấn đọc: số phiên, min/max ngày, min/max giá theo mã so với `trained_until`; bảng 5 dòng trong báo cáo; chưa chắc thì ghi "chưa kiểm chứng" | 2 giờ |
| DB-11 | B | Index chưa được chứng minh cho `/predictions/latest` (`DISTINCT ON ... ORDER BY ngay_du_doan DESC`); không có `CREATE INDEX` cho `du_doan` trong migration; chưa có EXPLAIN | `api.py:108-116`; `migration_additive.sql:13` | Low | "10 năm × 100 mã thì sao?" | `EXPLAIN (ANALYZE)` 3 truy vấn chính; nếu thiếu: `CREATE INDEX CONCURRENTLY IF NOT EXISTS ... ON du_doan(ma_co_phieu, ngay_du_doan DESC)` | 1 giờ |
| DB-12 | B | Backup trước deploy chưa thành quy trình, chưa có bằng chứng restore thử; `e02_full_backup_before_g3.dump` chỉ ~94 KB (cần xác nhận đủ bảng, **chưa kiểm chứng**) | `migrate_e10.py:143-147`; `backfill_history.py:19`; `ls -la` dump | Medium | "Mất DB trước hôm bảo vệ?" | `pg_dump -Fc klcn284` mới hôm nay, `pg_restore --list`, restore thử vào DB tạm; giữ 2 bản, 1 bản ngoài máy | 1–2 giờ |
| DB-13 | B | Có secret ở `stocktrain_e02/.env:6` (DB_PASSWORD); còn `.env.bak_*`, `.env.auth`; `LichTrinhTuDong` không có `.gitignore`; `fetch_stock_data.py` có mật khẩu mặc định giả `"CHANGE_ME"` | `.env:6`; `.env.bak_20261104`, `.env.bak_20261105`; `fetch_stock_data.py` (`DB_CONFIG`) | High nếu nộp/đẩy mã nguồn | Nộp nguyên thư mục là lộ mật khẩu DB | `.gitignore` (`.env*`, `*.dump`, `fetch_log_*`, `BACKUP_*`); chỉ nộp `.env.example`; đổi mật khẩu DB nếu từng đẩy remote | 20 phút |
| DB-14 | B | Múi giờ không thống nhất: `onupdate=datetime.utcnow` (naive) vào cột có tz; dùng cả `ZoneInfo('Asia/Ho_Chi_Minh')` và `timezone(timedelta(hours=7))`; evidence ghi `Asia/Bangkok` (đều UTC+7, kết quả đúng) | `models.py:47-48`; `model_service.py:72`; `e10_api.py:18`; `G5_DB_evidence_...json` | Low | Ít bị hỏi sâu | `db.func.now()` hoặc ghi hạn chế | 15 phút |
| DB-15 | B | Cột `ma_20` (SMA20) trùng tiền tố `ma_` với khóa (`ma_co_phieu`, `ma_gia`) | `models.py:87`; `fetch_stock_data.py:81` | Low | Chi tiết nhỏ | Không đổi tên; ghi từ điển dữ liệu | 10 phút |
| DB-16 | B (MCP) | `data_provider._from_postgres` mở kết nối mới mỗi lần, không retry; lỗi thì rơi sang vnstock/cache CSV (có nhãn `data_source` và cảnh báo >3 ngày làm việc) | `data_provider.py:61-92,127-153` | Low | "Mất DB thì chatbot ra sao?" | Dùng làm điểm mạnh khi trả lời | 0 |

### 3.3 Điểm tạm chấm
**B: 7.5/10** (lõi lưu dự báo rất tốt; trừ DB-03, DB-13, DB-08 và thiếu chứng minh index/đồng nhất dữ liệu train). **A xét riêng DB: 4/10** (không có DB thật, schema chết, dữ liệu RAM); có thể lên ~6/10 nếu báo cáo nói rõ "A là gateway, B giữ dữ liệu".

### 3.4 Câu hỏi dự kiến
1. **Sao lưu cả `du_doan` và `stocktrain_prediction_meta`?** `du_doan` là bảng E02 gốc; meta là bảng bổ sung additive để không đụng schema cũ, giữ hash nguồn, bundle, warnings; quan hệ 1-1 qua `ma_du_doan`, `ON DELETE CASCADE`.
2. **Tái lập một dự báo cũ?** Mỗi dự báo gắn `bundle_sha256`, `experiment_id`, `source_sha256`, `hat_giong`, siêu tham số; dự báo bất biến, nguồn đổi thì báo conflict.
3. **Chạy pipeline hai lần/ngày có trùng không?** Giá/chỉ báo upsert theo UNIQUE; E10 `ON CONFLICT DO NOTHING`; E02 advisory lock → `unchanged`. Thừa nhận UNIQUE của `du_doan` dựa vào tầng ứng dụng (DB-05).
4. **Dựng lại hệ thống từ đầu?** `RESTORE.md` (DB-03); thừa nhận chưa dùng Alembic.
5. **Mất kết nối DB? Có pool không?** API trả 503 `database_unavailable` (đã test); pipeline rollback từng mã; E10 lỗi không ảnh hưởng E02; chưa có pool vì quy mô demo.
6. **Dữ liệu train và DB có trùng không, đơn vị giá?** Bảng đối chiếu (DB-10), nếu chưa kiểm tra thì nói "chưa kiểm chứng".
7. **A có database nào, sao có schema.sql mà không dùng?** A là gateway/UI; dữ liệu ở PostgreSQL của B; schema.sql là thiết kế mở rộng (DB-01).

---

## 4. Kế hoạch sửa thống nhất của hội đồng

Đã gộp trùng: ML-05 = SE-07 = SE-06 (nhánh LSTM legacy); SE-04 = ML-12 (pin requirements); SE-10 = DB-13 (tạp vật/secret khi nộp); SE-01 + DB-13 (git và `.gitignore` cho B).

### P0 — Bắt buộc trước khi deploy (27–28/11)

| # | Việc | Mã | Ước lượng | Ghi chú an toàn |
|---|---|---|---|---|
| 1 | `run.py`: tắt `debug`, host `127.0.0.1` | SE-03 | 10′ | Thay đổi nhỏ |
| 2 | `.gitignore` + dọn bản nộp (`.env*`, `*.dump`, `fetch_log_*`, `BACKUP_*`); đổi mật khẩu DB nếu từng lên remote | DB-13, SE-10 | 30′ | Không xóa file, chỉ ignore/di chuyển — hỏi trước khi move |
| 3 | `git init` riêng cho B (`LichTrinhTuDong`, `stocktrain_mcp`), commit đầu | SE-01 | 1–2 giờ | **Hỏi bạn trước** (đụng cấu trúc repo) |
| 4 | Backup mới `pg_dump -Fc`, `pg_restore --list`, restore thử vào DB tạm | DB-12 | 1–2 giờ | Chỉ đọc DB thật |
| 5 | Baseline + bảng 25 model + out-of-sample sau 2025-08-19; đổi khung báo cáo sang "kết quả âm tính trung thực" | ML-01, ML-02, ML-11 | 1–1.5 ngày | Không retrain; chạy local, DB chỉ đọc |
| 6 | Sửa nhãn UP/DOWN trên UI + chú thích; hiển thị dấu `predicted_return` | ML-03 | 0.5 ngày | Chỉ đổi chữ/UI |
| 7 | Chốt nhánh LSTM legacy: chặn mã ngoài 5 mã E02 hoặc ghi deprecated; tách cổng 8000 nếu xung đột | ML-05, SE-07, SE-06 | 0.5 ngày | |
| 8 | Viết lại README A (và README chạy B) | SE-02 | 2–3 giờ | |
| 9 | Đưa notebook huấn luyện vào repo, ghi 3 điểm leakage | ML-04 | 0.5 ngày | Cần nhóm cung cấp notebook |
| 10 | Chốt phương án deploy: **demo local + video dự phòng** (khuyến nghị), hoặc Docker nhanh | SE-08 | 15′ quyết định | |

### P1 — Nên sửa (29/11)

| Việc | Mã | Ước lượng |
|---|---|---|
| `schema_baseline.sql` + `RESTORE.md`, thử trên DB tạm | DB-03 | 2–3 giờ |
| Ba truy vấn chỉ đọc: constraint `du_doan`, đối chiếu dữ liệu train–DB, EXPLAIN (+ index additive nếu thiếu) | DB-05, DB-10, DB-11 | 3 giờ |
| `pool_pre_ping`/`pool_recycle` | DB-08 | 30′ |
| Làm rõ vai trò `schema.sql` của A | DB-01, DB-02 | 30′ |
| Pin requirements (`pip freeze`) + thêm waitress | SE-04, ML-12 | 1 giờ |
| Chạy `pytest` cho `stocktrain_e02/tests` + `tests_auth`, chụp kết quả | SE-09 | 1 giờ |
| Hiển thị ±RMSE và cờ `reliability:"low"` khi OOD | ML-07, ML-08 | 0.75 ngày |
| Token MCP qua Bearer, giới hạn `forwarded_allow_ips` | SE-05 | 30′ |
| Loading/error state trên panel dự báo; rate limit `/api/chat` | SE-12 | 1 giờ |

### P2 — Để sau báo cáo (ghi vào "Hướng phát triển")
ML-06, ML-09, ML-10 (kiểm tra điều chỉnh giá đầy đủ), ML-13; DB-04, DB-06, DB-07, DB-09 (quy trình xử lý conflict), DB-14, DB-15; SE-11, SE-12 (logging có cấu trúc); Alembic/`schema_migrations`; `psycopg2.pool`; Docker Compose cho cả 4 service; CI; HTTPS + cookie Secure; E2E trình duyệt; test cho ml-service.

### Lịch
- **27–28/11:** P0 (ưu tiên 1, 2, 4, 5, 6, 7, 8).
- **29/11:** phần P0 còn lại + P1.
- **30/11:** đóng băng code; chạy smoke test (mục 2.3) trên bản dùng để demo; chạy `/health` làm nóng MCP; quay video demo dự phòng; chuẩn bị phương án chạy local khi mạng hỏng; sao lưu DB lần cuối.
- **01/12:** mở sẵn các trang demo trước 30 phút, đăng nhập sẵn, có video và ảnh chụp dự phòng.

### Thay đổi cần bạn duyệt trước khi làm (Bước 4)
- `git init` thư mục B và nhánh `fix/pre-defense` (A là repo thật; B hiện chưa có repo riêng, git root là home).
- Chạy `pg_dump`/`pg_restore` thử và các truy vấn chỉ đọc trên DB `klcn284`; **không** ALTER/CREATE INDEX trên DB thật nếu chưa được bạn đồng ý.
- Không retrain model; nếu cần sẽ báo trước và ghi metric cũ/mới.

---

## 5. Đã sửa / Chưa sửa / Lý do (cập nhật 27/11/2026)

### Đã sửa
| Mã | Việc đã làm | Kiểm chứng | Tác động cần biết |
|---|---|---|---|
| ML-14 | Sửa `predict_bundle.py` ở **hai bản giống nhau**: `stocktrain_mcp/bundle_v1_profit_export_only_NEW/` và `LichTrinhTuDong/stocktrain_e02/bundle_v1_profit_export_only_NEW/`. Dòng ~211: `iloc[-look_back:]` → `iloc[-look_back-1:-1]`; dòng ~177: điều kiện đủ lịch sử LSTM `look_back` → `look_back + 1`. Không đổi model/scaler/dữ liệu, không retrain, không đụng DB | Probe FPT (dữ liệu tổng hợp): LSTM **+0,724% → +1,240%** (n=400) và +0,723% → +1,239% (n=130); LR/RF/XGB/SVR **không đổi**. `python -m stocktrain_e02.verify_bundle` → "25 artifacts, 25/25 roundtrip PASS" (chạy từ thư mục `LichTrinhTuDong`). Hai bản có cùng md5 `2ec5b509…` | (1) Hash bundle đổi (`model_service.py:27` tính cả `predict_bundle.py`) → hash mới `640b12b6…`; lần chạy pipeline kế tiếp sẽ tạo dòng `mo_hinh_ml` mới, dự báo cũ trong DB giữ nguyên (suy ra từ code, **chưa chạy thử trên DB**). (2) Dự báo LSTM trước và sau ngày 27/11 khác nhau, cần ghi chú trong báo cáo. (3) Bản gốc để hoàn tác nằm ở thư mục tạm `...\scratchpad\bak_ml14\` (`predict_bundle.mcp.py`, `predict_bundle.flask.py`) — nên chép sang chỗ khác |

### Chưa sửa
Tất cả các mục còn lại ở mục 1–4. Lý do: bạn yêu cầu làm từng phần; **phần deploy (Phần 2) chưa làm**; các sửa đổi khác cần bạn duyệt trước.

### Chưa kiểm chứng (nhớ nói thẳng khi bị hỏi)
- Chạy lại notebook trên Colab; số liệu thật của cache E00–E10; tác động thực của ML-14 lên độ chính xác (probe chỉ dùng dữ liệu giá tổng hợp).
- DB sống: constraint, index, EXPLAIN, restore từ dump.
- UI responsive, chạy app đầy đủ có đăng nhập, XSS.

---

## 6. Bạn nên tập trung vào gì (theo thứ tự)

**Nguyên tắc khi bảo vệ:** kết quả mô hình là âm tính (R² âm, hướng đúng ≈ 50%). Đừng nói "mô hình dự báo tốt". Hãy nói: *pipeline chặt chẽ, đánh giá trung thực, hệ thống đầy đủ, kết luận phù hợp với giả thuyết thị trường gần hiệu quả*. Tên đề tài là "dự báo lợi nhuận", nên hãy chuẩn bị sẵn lời giải thích cho kết quả này.

### Việc quyết định kết quả (làm trước)
1. **Deploy lên web (yêu cầu của trường).** Cần chốt nền tảng và phương án DB cho Flask B + PostgreSQL (hiện chạy local + Task Scheduler). Chưa làm; cần bạn chọn nền tảng. Luôn giữ video + bản chạy local làm dự phòng. (SE-08)
2. **Bảng baseline + out-of-sample sau 2025-08-19** cho 25 mô hình (ML-01, ML-02, ML-11). Tốn nhiều công nhất (~1–1,5 ngày), nhưng là câu hỏi chắc chắn bị hỏi.
3. **Đổi chú thích nhãn UP/DOWN** trên UI (ML-03) và chốt nhánh LSTM legacy của A (ML-05, SE-07).
4. **Bảo mật bản nộp:** `run.py` tắt debug (SE-03); `.gitignore` + không nộp `.env`, `*.dump`, `fetch_log_*` (DB-13, SE-10).
5. **README A đủ để người khác chạy lại** (SE-02) và `git init` cho B (SE-01, bạn đã cho phép; sẽ báo trước khi thay đổi).

### Việc nên làm nếu còn thời gian
Backup + restore thử DB (DB-12); `schema_baseline.sql` + `RESTORE.md` (DB-03); 3 truy vấn chỉ đọc (DB-05, DB-10, DB-11); pin requirements (SE-04); chạy pytest cho `stocktrain_e02/tests` (SE-09); ±RMSE trên giao diện (ML-07).

### Cần chuẩn bị để trả lời (không cần sửa code)
- **Leakage:** "Scaler và chọn feature chỉ fit trên Train; walk-forward có purge = horizon; Fold 4 khóa; seed 42" (ML-04b).
- **LSTM:** "Cửa sổ 60 phiên liền trước ngày dự báo; đã phát hiện và sửa lệch 1 ngày giữa train và serve (ML-14)".
- **Hạn chế đã biết của notebook** (hyperparameter E00–E08 chọn từ main split, E01 chưa chạy, E04 không trích, chỉ trích Sharpe `next_day`).
- **A là gateway/UI; B giữ dữ liệu** (DB-01). Chưa có pool, chưa dùng Alembic: nhận là hạn chế, nêu hướng phát triển.

### Cần bạn trả lời/quyết định
- Nền tảng deploy và nơi đặt PostgreSQL.
- Có cần tôi chạy tiếp ML-01/02/11 (baseline + out-of-sample)? Việc này **chỉ đọc DB, không retrain**. Nếu sau này cần retrain, tôi sẽ báo bạn trước.
- Chép `bak_ml14` sang nơi an toàn.
