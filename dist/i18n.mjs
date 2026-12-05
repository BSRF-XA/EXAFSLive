import {installTermTips} from './terminology.mjs';
// Exact UI strings and narrowly scoped templates; scientific values and user file names stay intact.
const pairs = `Download raw data & structure|下载原始数据与结构
Pre-edge and post-edge energy limits are relative to E₀. Leave these limits or E₀ blank for automatic values.|边前、边后拟合区间均填写相对 E₀ 的能量差；这些区间或 E₀ 留空时由程序自动确定。
Pre-edge start (E − E₀, eV)|边前起点（E − E₀，eV）
Pre-edge end (E − E₀, eV)|边前终点（E − E₀，eV）
Post-edge start (E − E₀, eV)|边后起点（E − E₀，eV）
Post-edge end (E − E₀, eV)|边后终点（E − E₀，eV）
Post-edge polynomial degree|边后归一化多项式阶数
FT window taper width dk (Å⁻¹)|傅里叶窗过渡宽度 dk (Å⁻¹)
These FT settings also update the k→R transform. Choose its window type in the R panel.|这些参数会同步到 k→R 变换设置；窗函数类型在 R 页面选择。
Background removal (AUTOBK)|背景扣除（AUTOBK）
These settings control the background spline. Its k weight and Hanning window are separate from the k→R transform settings above.|以下参数用于求取背景样条；这里的 k 权重和 Hanning 窗与上方 k→R 变换设置分别控制。
Background k-weight exponent|背景扣除的 k 权重指数
Background window taper dk (Å⁻¹)|背景窗过渡宽度 dk (Å⁻¹)
Points per end for clamping|每端约束点数
Low-k clamp weight|低 k 端约束权重
High-k clamp weight|高 k 端约束权重
Endpoint clamps penalize departures of χ(k) from zero at each end. A weight of 0 disables that end; 0 points disables both ends.|端点约束使 χ(k) 两端趋近零，抑制端部偏离。权重为 0 时关闭对应一端的约束；点数为 0 时关闭两端约束。
Larch: background removal and endpoint clamps|Larch：背景扣除与端点约束说明
Exclude energy ranges (eV)|剔除能量区间（eV）
Use the original energy values in the imported file, before applying Energy shift. Separate ranges with semicolons, for example 9300:9305; 9500:9502. Leave blank to include all points.|按导入文件中的原始能量填写，不加“能量平移”值。多个区间用分号分隔，例如 9300:9305; 9500:9502。留空则保留全部数据点。
After reprocessing, fit the updated spectrum again.|重新预处理后，请用更新后的谱重新拟合。
Saved fit history remains available in Results.|已保存的拟合历史仍可在“结果”中查看。
Path plane|所选路径平面
Energy shift ΔE₀ · eV|能量修正 ΔE₀ · eV
Path length change ΔR · Å|路径长度变化 ΔR · Å
Disorder σ² · Å²|距离无序 σ² · Å²
Average repeat measurements|重复测量取平均
Average measurements of the same sample under the same conditions. Existing energy shifts are applied first; spectra are interpolated over their common energy range and given equal weight.|对同一样品、同一条件的重复测量取平均。先应用已设置的能量平移，再在共同能量范围内插值，每条谱的权重相同。
A new spectrum is created; the original scans are kept. Process the average to estimate its noise from the repeat measurements.|生成一条新的平均谱，保留原始各次测量。对平均谱进行预处理后，可利用重复测量估计噪声。
Select at least two repeat scans.|请先勾选至少两条同一样品、同一条件的重复测量谱。
Repeat scans must have the same element and edge.|参与平均的谱必须具有相同的吸收元素和吸收边。
Merged spectrum created. Preprocess it to estimate repeat-scan noise.|平均谱已生成。点击“预处理实验谱”提取 EXAFS 并估计重复测量噪声。
Atomic structure|原子结构
Appearance|外观
Representation|显示方式
Ball and stick|球棍模型
Sphere model|球模型
Highlight paths|突出散射路径
Atom size|原子显示大小
Soft gray|浅灰
White|白色
Dark|深色
Path atom labels|路径原子标签
Neighbor connections|近邻连线
Unit cell|晶胞边框
Viewing direction|观察方向
Isometric view|立体视角
Along X|沿 X 轴
Along Y|沿 Y 轴
Along Z|沿 Z 轴
Drag to rotate · Ctrl + wheel to zoom|拖动旋转 · Ctrl＋滚轮缩放
Average selected measurements of the same sample and conditions|对勾选的同一样品、同一条件的重复测量取平均
Sphere size is illustrative. Neighbor connections follow a distance cutoff; colored arrows show FEFF paths.|球的大小仅用于显示。近邻连线按距离筛选；彩色箭头表示 FEFF 散射路径。
Create merged spectrum|生成平均谱
Merged spectrum name|平均谱名称
Potential: non-self-consistent FEFF, EXCHANGE 0. Check convergence by increasing the cluster radius while keeping RPATH fixed, then compare RPATH, NLEG and retained paths.|势模型：非自洽 FEFF，EXCHANGE 0。先固定 RPATH 并扩大原子簇检查收敛，再比较 RPATH、NLEG 和保留路径。
Scientific validation and FEFF convergence|科学核对与 FEFF 收敛结果
Fourier window exceeds valid model k after ΔE₀. Adjust k limits or ΔE₀.|ΔE₀ 调整后，傅里叶窗口超出模型有效 k 范围。请调整 k 区间或 ΔE₀。
Fourier window exceeds the measured k range.|傅里叶窗口超出实验谱的 k 范围，请缩小区间。
Wait for the current spectrum calculation before exporting.|请等待当前参数的谱形计算完成后再导出。
XAS analysis|吸收谱分析
Spectra|谱图
Structure|结构
Fit statistics|拟合统计
Reduced χ²|约化 χ²
Parameter estimates|参数估计
Parameter|参数
Value|数值
Approx. SE|近似标准误差
Group interpretation|路径组参数解释
Group|路径组
Conditional N|配位数 N（依赖固定 S₀²）
Parameter correlation matrix|参数相关矩阵
Diagnostics|诊断
Download fit report|下载拟合报告
Local convergence reached|达到局部收敛条件
Current best · not converged|当前最佳结果 · 尚未收敛
Saved result awaiting application|结果已保存，等待应用
Apply saved result|应用已保存结果
Saved fit history|拟合历史
Choose a saved result|选择已保存结果
Unavailable.|不可用。
Structural interpretation uses the selected FEFF model and parameter constraints.|结构解释以所选 FEFF 模型和参数约束为依据。
Local linear approximation conditional on the selected structure, fixed preprocessing and noise model; excludes systematic errors.|局部线性近似误差，以当前结构、固定预处理和噪声模型为条件，不包含系统误差。
Reduced chi-square >10: the stated noise does not explain the residual; review model mismatch and systematic errors.|约化 χ² 大于 10：当前噪声估计不足以解释残差，请检查模型差异与系统误差。
Rank-deficient Jacobian: individual parameter errors are unavailable.|雅可比矩阵秩不足，无法分别估计参数误差。
Approximate errors unavailable: incomplete convergence, active bounds, or singular covariance.|近似误差不可用：尚未收敛、参数触及边界或协方差奇异。
Different initializations found materially different parameters with similar residuals.|不同初值得到的参数差异较大，但残差接近；可能存在多解。
S02 is not calibrated. SS amplitudes are N*S02; absolute coordination numbers are not reported.|S₀² 尚未标定。单散射有效幅度对应 N×S₀²，不报告绝对配位数。
The FEFF path set is truncated; assess path coverage and model adequacy.|FEFF 路径集合经过截断，请检查保留路径是否充分。
The budget ended before any Bayesian candidate was evaluated; retained local/Sobol results.|计算预算结束前未完成贝叶斯候选评估，已保留局部搜索与 Sobol 结果。
Large R-factor (>0.05): inspect residual structure, path coverage and preprocessing. This is a heuristic adequacy flag, not a universal acceptance threshold.|R-factor 大于 0.05，请检查残差特征、路径覆盖和预处理；该数值是检查提示，不是统一验收阈值。
Help|使用帮助
Examples|示例
Project|项目
Open project|打开项目
Save project|保存项目
Export|导出
Compute service|计算服务
Connecting|正在连接
Startup failed|启动失败
The application could not start. Reload this page. If the problem persists, reopen EXAFS Live using the launcher.|应用未能启动。请刷新页面；若仍无法启动，请通过启动程序重新打开 EXAFS Live。
Disconnected|未连接
+ Import spectra|＋ 导入实验谱
Average repeat scans|重复测量取平均
Process spectrum|预处理实验谱
Structure & FEFF|导入结构 / 计算 FEFF
Fit spectrum|拟合
Stop|停止
Local structure|原子结构
Edit structure|编辑结构
Focus path|正视所选路径
Local environment|吸收原子及近邻
Path atoms only|仅路径原子
Full cluster|全部原子
Display|显示设置
Atom labels|原子标签
Distance contacts|距离连线
Reset view|复位视角
Orthographic|正交投影
Scattering paths|散射路径
All|全选
Filtered|选择筛选项
Clear|清空
Filter by path, element or SS / MS|搜索路径、元素或 SS / MS
Path / representative route|路径 / 代表散射路线
Display selection only; model inclusion is set in Parameters.|此处选择用于展示；参与计算的路径组在参数中设置。
One representative geometry per FEFF path. Spectral contributions include degeneracy.|每条 FEFF 路径显示一种代表几何；谱贡献已包含简并度。
Chart tool|图表操作
Inspect|查看数值
Box zoom|框选放大
Pan|平移
Ctrl + wheel to zoom · double-click to fit axes|Ctrl＋滚轮缩放 · 双击恢复坐标范围
Zoom in|放大
Zoom out|缩小
Fit axes|恢复坐标范围
Reset plots|重置坐标
Absorption|吸收谱
Residual|残差
Initial|初始模型
Experiment|实验谱
Current model|当前模拟谱
Fit|拟合结果
Comparison|比较
Background|背景
Normalized μ(E)|归一化 μ(E)
Raw μ(E)|原始 μ(E)
Absorption · E|吸收谱 · E
Fourier transform · χ(R)|傅里叶变换 · χ(R)
Magnitude|模值
Real part|实部
Imaginary part|虚部
Experiment − model|实验 − 模型
Complex R · Re / Im|复数 R · 实部 / 虚部
Weighted k|加权 k 空间
Parameters|参数
Fit settings|拟合设置
Results|结果
Undo|撤销
Redo|重做
Restore fit|恢复拟合参数
Parameter group|参数组
All groups|所有组
All linked parameters|全部联动参数
Effective amplitude|有效幅度
Free|参与拟合
Fixed|保持不变
Bounds|允许范围
to|至
Parameter sharing & model groups|参数联动与路径分组
Included in the calculation|参与计算的路径组
Amplitude calibration|幅度标定
Use an independently calibrated S₀² to report conditional coordination numbers.|输入独立标定的 S₀² 后，可报告该标定条件下的配位数。
Fixed S₀²|固定 S₀²
Not calibrated|未标定
Apply|应用
Saved comparisons|已保存的参数对照
Save current parameters|保存当前参数
No snapshots yet.|尚未保存对照。
Compare the real and imaginary parts in R space.|同时拟合 R 空间的实部与虚部。
k minimum (Å⁻¹)|k 下限 (Å⁻¹)
k maximum (Å⁻¹)|k 上限 (Å⁻¹)
R minimum (Å)|R 下限 (Å)
R maximum (Å)|R 上限 (Å)
k weight|k 权重
Hanning taper dk (Å⁻¹)|Hanning 窗宽 dk (Å⁻¹)
Search strategy|拟合算法
Bayesian search + local refinement|贝叶斯搜索＋局部精修
Single-start local least squares|单起点局部最小二乘
Differential evolution + local refinement|差分进化＋局部精修
Sobol + multistart least squares|Sobol＋多起点最小二乘
Bayesian + local|贝叶斯＋局部精修
Local least squares|局部最小二乘
Multistart|多起点
Differential evolution|差分进化
Budget (seconds)|最长拟合时间（秒）
Random seed|随机种子
Maximum global evaluations|全局搜索最大评估次数
Fit results will appear here.|拟合完成后在此查看结果。
Ready to fit.|可以开始拟合。
Job log|计算记录
No data|无数据
Raw data|原始数据
Processed|已预处理
Fit solution|拟合解
Current best|当前最佳结果
Manually modified|已手动调整
Exploring|交互探索
Open a spectrum|打开实验谱
Start with an experimental spectrum|从实验谱开始
Import an experimental spectrum or choose an example.|导入实验谱，或选择示例。
Import μ(E), transmission, fluorescence or yield data. Choose an example to explore the full workflow.|导入 μ(E)、透射、荧光或产额数据，也可通过示例体验完整流程。
Import a CIF or XYZ structure.|导入 CIF 或 XYZ 结构。
Preprocess a spectrum and attach a structure to enable parameters.|预处理实验谱并计算结构路径后，即可调整参数。
Attach a matching structure to enable forward calculation and Fit.|导入对应结构并计算 FEFF，开始前向计算与拟合。
No matching scattering paths.|没有匹配的散射路径。
Single scattering|单次散射
Multiple scattering|多重散射
Geometry verified|几何已核对
Degeneracy|等价路径数
Import experimental spectra|导入实验谱
Saved mapping|已保存的列映射
Custom|自定义
Signal mode|信号模式
Absorption μ|吸收 μ
Transmission ln(I0 / It)|透射 ln(I0 / It)
Fluorescence sum / I0|荧光通道求和 / I0
Electron yield / I0|电子产额 / I0
Energy column|能量列
Energy unit|能量单位
Signal column / I0 for transmission|信号列 / 透射模式的 I0
Transmitted intensity It|透射强度 It
Incident intensity I0 (fluorescence / yield)|入射强度 I0（荧光 / 产额）
Fluorescence channels (sum selected columns)|荧光通道（所选列求和）
Absorber element|吸收元素
Absorption edge|吸收边
Choose element|选择元素
Use each file’s element and edge from its XDI header|使用各文件 XDI 表头中的元素和吸收边
Extract EXAFS and open E / k / R after import|导入后自动提取 EXAFS 并显示 E / k / R
Optional mapping template name|列映射模板名称（可选）
No detector dead-time or self-absorption correction is assumed. Import corrected signals when these effects matter.|若存在探测器死时间或自吸收效应，请导入已校正的信号。
Extract EXAFS|提取 EXAFS
Energy shift (eV)|能量平移 (eV)
E₀ (eV, blank = detect)|E₀（eV，留空自动识别）
Pre-edge minimum (eV relative E₀)|边前下限（相对 E₀，eV）
Pre-edge maximum (eV relative E₀)|边前上限（相对 E₀，eV）
Normalization minimum (eV relative E₀)|归一化下限（相对 E₀，eV）
Normalization maximum (eV relative E₀)|归一化上限（相对 E₀，eV）
Normalization degree|归一化多项式阶数
Rbkg (Å)|背景截断 Rbkg (Å)
Background k minimum|背景 k 下限
Background k maximum|背景 k 上限
FT k minimum|傅里叶变换 k 下限
FT k maximum|傅里叶变换 k 上限
Window taper dk|窗函数过渡宽度 dk
Import a CIF or XYZ, select the absorber site and calculate its scattering paths.|导入 CIF 或 XYZ，选择吸收位点并计算散射路径。
Reuse a matching calculated model|复用已计算的匹配模型
Build a new model|计算新模型
CIF or XYZ file|CIF 或 XYZ 文件
Select a CIF or XYZ file.|选择 CIF 或 XYZ 文件。
Drag to rotate · Ctrl + wheel to zoom. CIF preview shows the input cell; FEFF builds a local cluster.|拖动旋转，滚轮缩放。CIF 预览显示输入晶胞；FEFF 计算使用局域原子簇。
The selected edge is used for both spectrum processing and FEFF.|所选吸收边同时用于实验谱处理和 FEFF。
Absorber site (1-based)|吸收位点（从 1 开始编号）
Cluster radius (Å)|原子簇半径 (Å)
Maximum paths|保留的最大路径数
FEFF calculation settings|FEFF 计算设置
Maximum half-path length RPATH (Å)|最大半路径长度 RPATH (Å)
Maximum legs NLEG|最大散射段数 NLEG
FEFF k maximum (Å⁻¹)|FEFF 的 k 上限 (Å⁻¹)
Path selection & FEFF input|路径选择与 FEFF 输入
Explicit FEFF path IDs, comma separated|指定 FEFF 路径编号（逗号分隔）
The FEFF input is saved with the calculated model.|FEFF 输入随计算模型保存。
Current path catalog and provider capabilities|当前路径目录与计算能力
FEFF8L uses one absorber and orientation averaging. Import an ordered structure with resolved occupancies.|FEFF8L 使用单吸收位点和取向平均。导入结构需具有明确的原子占位。
Calculate / attach model|计算 / 应用模型
Edit atomic structure|编辑原子结构
Select an atom in 3D or in the list. Edit Cartesian coordinates in Å. Cell edits keep Cartesian coordinates fixed. Periodic edits are saved as P1.|在三维图或列表中选择原子，编辑笛卡尔坐标（Å）。修改晶胞时保持笛卡尔坐标不变；周期结构按 P1 保存。
Undo edit|撤销编辑
Redo edit|重做编辑
Reset edits|还原输入结构
Download structure|下载结构
Atom|原子
Element|元素
Unit cell vectors / Å|晶胞基矢 / Å
Apply coordinates to preview|应用坐标到预览
Draft changed. Apply coordinates, then calculate FEFF to update paths and spectra.|草稿已修改。应用坐标后，重新计算 FEFF 以更新路径和谱形。
Coordinates applied. Calculate FEFF to create paths for this structure.|坐标已应用。计算 FEFF 后生成该结构的散射路径。
Input structure. FEFF is recalculated after geometry changes.|当前为输入结构。几何改变后需重新计算 FEFF。
Apply the edited coordinates before calculating FEFF.|请先应用编辑后的坐标，再计算 FEFF。
Atoms are closer than 0.4 Å, including periodic images. Resolve the overlap.|原子间距小于 0.4 Å（包括周期映像），请调整重叠原子。
Use a finite, right-handed cell with nonzero volume.|晶胞需为体积非零的右手基矢，且数值有限。
Choose a valid chemical element.|请选择有效的化学元素。
Parameter|参数
Value|数值
Approx. SE|近似标准误差
Group interpretation|路径组解释
Group|组
Conditional N|配位数 N（依赖固定 S₀²）
Parameter correlation matrix|参数相关矩阵
Unavailable.|不可用。
Diagnostics|诊断
Structural interpretation uses the selected FEFF model and parameter constraints.|结构解释基于当前 FEFF 模型及参数约束。
Download fit report|下载拟合报告
Saved fit history|拟合历史
Choose a saved result|选择已保存的结果
Export current work|导出当前工作
Export format|导出格式
Energy curves CSV|能量空间曲线 CSV
k-space curves CSV|k 空间曲线 CSV
R-space curves CSV|R 空间曲线 CSV
Fit parameter table CSV|拟合参数表 CSV
Readable fit report HTML|拟合报告 HTML
Complete fit result JSON|完整拟合结果 JSON
Three-space figure SVG|三空间图 SVG
Three-space figure PNG|三空间图 PNG
Download|下载
Experimental examples|实验示例
Add an example to this project. Each contains measured absorption, processing settings, an initial structure and FEFF paths.|向当前项目添加示例。每个示例包含实测谱、处理设置、初始结构及 FEFF 路径。
Open|打开
Use Import spectra for your measurements, then Structure & FEFF for their CIF or XYZ model.|使用“导入实验谱”打开自己的数据，再通过“结构与 FEFF”导入对应结构。
Working with EXAFS Live|使用 EXAFS Live
Import and process|导入与预处理
Import spectra opens raw absorption immediately. Automatic preprocessing adds k and R. Check element, edge and detector columns.|导入后立即显示原始吸收谱，自动预处理后显示 k 和 R。请核对元素、吸收边和探测器列。
Explore paths|查看路径
All selects every path for display. Filtered adds matching paths. Clear hides contributions. Model inclusion is set separately in Parameters.|“全选”显示所有路径，“选择筛选项”添加匹配路径，“清空”隐藏路径贡献。参与计算的路径组在“参数”中设置。
Control the charts|控制图表
Inspect lets the page scroll normally. Box zoom selects an interval; Pan moves within the data. Ctrl + wheel zooms gently. Double-click or ↺ restores axes. The y scale stays fixed while parameters change.|“查看”模式下可正常滚动页面。“框选放大”选择区间，“平移”在数据范围内移动。Ctrl＋滚轮平缓缩放；双击或 ↺ 恢复坐标范围。调参时纵轴保持不变。
Edit a structure|编辑结构
Structure & FEFF → Edit atomic structure. Select an atom, edit coordinates, apply, then calculate FEFF. Changes remain a draft until a new model succeeds.|打开“结构与 FEFF → 编辑原子结构”，选择原子、修改坐标、应用并计算 FEFF。新模型计算成功前，修改保存在草稿中。
Fit and save|拟合与保存
Set parameter bounds and Free / Fixed, select an algorithm, then Fit. Results contains the report. Project saves spectra, models and fit results together.|设置参数上下限和自由/固定状态，选择算法并开始拟合。在“结果”下载报告；通过“项目”同时保存谱、模型和拟合结果。
Close dialog|关闭对话框
Ready|就绪
completed|已完成
running|运行中
queued|排队中
cancelled|已取消
Initial local refinement|初始局部精修
Sobol exploration|Sobol 采样
Bayesian search|贝叶斯搜索
Candidate local refinement|候选解局部精修`;
const dict=new Map(pairs.split('\n').map(line=>{const i=line.indexOf('|');return[line.slice(0,i),line.slice(i+1)];}));
let language='en';
for(const line of `Energy (eV)|能量 (eV)
Curve clipped · fit Y|曲线超出显示范围 · 适配纵轴
Edge|吸收边
E₀ (eV; blank = auto)|E₀（eV；留空自动识别）
Pre-edge start (eV)|边前起点（相对 E₀，eV）
Pre-edge end (eV)|边前终点（相对 E₀，eV）
Normalization start (eV)|归一化起点（相对 E₀，eV）
Normalization end (eV)|归一化终点（相对 E₀，eV）
Normalization polynomial degree|归一化多项式阶数
Background k start (Å⁻¹)|背景 k 起点 (Å⁻¹)
Background k end (Å⁻¹)|背景 k 终点 (Å⁻¹)
FT k start (Å⁻¹)|变换 k 起点 (Å⁻¹)
FT k end (Å⁻¹)|变换 k 终点 (Å⁻¹)
Taper dk (Å⁻¹)|窗宽 dk (Å⁻¹)
Background spline options|背景样条设置
Background k weight|背景 k 权重
Background taper dk|背景窗宽 dk
Endpoint count|端点约束点数
Low-k clamp|低 k 端约束权重
High-k clamp|高 k 端约束权重
Use matching spline and window settings when comparing with Athena or Larch.|与 Athena 或 Larch 对照时，请保持样条、端点约束和窗函数设置一致。
Exclude raw energy interval (eV), e.g. 9300:9305; 9500:9502|排除原始能量区间（eV），如 9300:9305; 9500:9502
Works without a structure. Blank numeric fields use automatic defaults. Energy intervals for normalization are relative to E₀.|无需结构即可预处理。数值留空时使用自动默认值；边前和归一化区间均相对 E₀。
Mask ranges use original, unshifted energies. Reprocessing records settings and invalidates the active fit, while preserving fit history.|排除区间对应未经平移的原始能量。重新处理后保存设置并清除当前拟合，拟合历史保留。
Above E₀ + 80 eV: the total includes the fixed background; path curves show χⱼ(E) around zero.|E₀＋80 eV 以上：总谱包含固定背景，路径曲线显示以零为基线的 χⱼ(E)。
Path magnitudes show individual signals; the total comes from the complex sum. R is uncorrected for phase.|模值表示各路径的单独贡献；总谱由复数信号叠加得到。R 未作相移校正。
R is uncorrected for scattering phase.|R 未作散射相移校正。
Displayed lengths include the shared uniform strain.|显示长度已包含共享的均匀应变。
Reference coordinates; group ΔR modifies the spectrum.|显示参考坐标；分组 ΔR 用于修改谱形。
Leg|散射段
Length / Å|长度 / Å
FEFF geometry conventions|FEFF 几何约定
RPATH is half the full scattering route. NLEG = 2 selects single scattering; larger values include multiple scattering. Maximum paths limits the paths retained for analysis.|RPATH 是完整散射路线长度的一半。NLEG＝2 仅计算单散射，更大值包含多重散射。“最大路径数”限定保留用于分析的路径数量。
Resolve partial occupancies into an ordered structure before import.|该结构含部分占位或混合占位，请先建立明确的有序结构。
CIF symmetry expansion disagrees with its declared composition. Check symmetry operators, sites and occupancies.|CIF 对称展开后的元素比例与声明的化学式不符，请检查对称操作、原子位点和占位。
No data|无数据
Experimental data|实验谱
Initial CIF|初始 CIF
Raw data & structure|原始数据与结构
Source|来源
Elapsed|耗时
Evaluations|评估次数
Independent points|独立信息点
Approximate local errors; conditional on structure, background and noise. Systematic uncertainty is not included.|局部近似误差以当前结构、背景和噪声模型为条件，不包含系统误差。
Export downloaded.|导出文件已下载。
Imported. Extracting EXAFS…|导入完成，正在提取 EXAFS…
Raw spectra imported.|已导入原始实验谱。
Choose the absorber element for files without an XDI element header.|文件没有 XDI 元素表头，请选择吸收元素。
Select a group to edit its independent parameters.|选择路径组以编辑独立参数。
Edit values, bounds and Free / Fixed once in|在“参数”中统一编辑数值、上下限和自由/固定状态：
Compute service unavailable. Reload to reconnect.|计算服务未连接。请刷新页面重新连接。`.split('\n')){const i=line.indexOf('|');dict.set(line.slice(0,i),line.slice(i+1));}
for(const row of `Start with an experimental spectrum|请选择或导入实验谱
Open a spectrum|打开实验谱
Select a path to inspect its geometry and spectrum.|选择散射路径，查看其几何与谱贡献。
Raw experimental signal. Process spectrum to normalize μ(E) and extract χ(k).|原始实验信号。预处理后可获得归一化 μ(E) 和 χ(k)。
EXAFS reconstruction with fixed experimental background; no XANES prediction.|基于固定实验背景的 EXAFS 重建；不用于预测 XANES。
R is uncorrected for scattering phase. Path magnitudes are not additive.|R 未经散射相位校正。各路径的模不能直接相加。
E · Absorption|E · 吸收谱
k · EXAFS|k · 精细结构
R · Fourier transform|R · 傅里叶变换
Compare with|对比模型
Saved fit|已保存拟合
Absorption μ(E)|吸收系数 μ(E)
Background curves|背景处理曲线
Residual · experiment − model|残差 · 实验 − 模型
Residual · real and imaginary parts|残差 · 实部与虚部
k → R Fourier transform|k → R 傅里叶变换
Fourier transform χ(R)|傅里叶变换 χ(R)
Select fit interval|选择拟合区间
Window function|窗函数
Window taper dk (Å⁻¹)|窗参数 dk (Å⁻¹)
Display radius (Å)|显示截断半径 (Å)
Weighted χ RMS|加权路径信号均方根
Vary|参与拟合
Fixed|固定
Amplitude factor N S₀² / Nref|振幅因子 N S₀² / Nref
Coordination number N|配位数 N
Mean-square relative displacement σ² · Å²|平均平方相对位移 σ² · Å²
Atomic background μ₀(E)|原子背景 μ₀(E)
Pre-edge baseline|边前基线
Post-edge normalization polynomial|边后归一化多项式
Scattering amplitude & phase|散射振幅与相位
FEFF path amplitude includes the reduction factor. Total phase is in radians. These are fixed scattering factors; χ(k) also depends on N, S₀², ΔE₀, ΔR and σ².|FEFF 路径振幅包含振幅缩减因子，总相位单位为弧度。这些是固定散射因子；χ(k) 还取决于 N、S₀²、ΔE₀、ΔR 和 σ²。
Export path factors|导出路径散射因子
FEFF amplitude|FEFF 路径振幅
Total phase (rad)|总相位 (rad)
Load experimental data|载入实验数据
Half of the total scattering-path length; fitted value includes ΔR.|散射路径总长度的一半；此处显示的拟合值包含 ΔR。
Number of equivalent scattering paths represented by this FEFF path.|此 FEFF 路径代表的等价散射路径数量。
Cu foil · K edge|铜箔 · K 边
Cu foil · saved fit|铜箔 · 已保存拟合
Cu foil · 10 K|铜箔 · 10 K
FeO powder · Fe K edge|氧化亚铁粉末 · Fe K 边
Pt foil · L₃ edge|铂箔 · L₃ 边
Ni metal · K edge|金属镍 · K 边
10 K experiment with the original FEFF reference. Drag parameters and run a fit.|10 K 实验数据与 FEFF 参考路径，可调节参数并执行拟合。
The original fitted example. Compare experiment, fit and subsequent manual adjustments.|已完成拟合的示例，可对比实验、拟合与手动调整后的结果。
Experimental transmission data, APS 20-BM. Rock-salt initial structure with Fe–O and Fe–Fe scattering paths.|APS 20-BM 实验透射数据。初始结构为岩盐型，包含 Fe–O 和 Fe–Fe 散射路径。
Experimental transmission data, APS 13-ID-C. FCC initial structure and Pt L₃ scattering paths.|APS 13-ID-C 实验透射数据。初始结构为面心立方，包含 Pt L₃ 边散射路径。
Measured Ni foil from the Larch examples. FCC initial structure, seven FEFF paths and an independent Larch fitting comparison.|Larch 示例中的镍箔实测数据，包含面心立方初始结构、七条 FEFF 路径及独立 Larch 拟合对照。
Add an example to this project. Each contains measured absorption, processing settings, an initial structure and FEFF paths.|向当前项目添加示例。每个示例包含实测吸收谱、预处理设置、初始结构和 FEFF 路径。
Use Import spectra for your measurements, then Structure & FEFF for their CIF or XYZ model.|使用“导入实验谱”载入测量数据，再通过“结构与 FEFF”设置相应的 CIF 或 XYZ 模型。
Import μ(E), transmission, fluorescence or yield data. Choose an example to explore the full workflow.|可导入 μ(E)、透射、荧光或电子产额数据，也可选择示例体验完整分析流程。
No matching scattering paths.|没有符合条件的散射路径。
Preprocess a spectrum and attach a structure to enable parameters.|预处理实验谱并添加结构模型后，可调节拟合参数。
Raw μ(E)|原始吸收系数 μ(E)
Normalized μ(E)|归一化吸收系数 μ(E)
Hanning|Hanning 窗
Parzen|Parzen 窗
Welch|Welch 窗
Sine|正弦窗
Kaiser–Bessel|Kaiser–Bessel 窗
Drag across either R plot to set the fitting interval|在任一 R 图中横向拖动，设置拟合区间
Parameters|参数
Fit settings|拟合设置
Results|结果
Calibration updated. Effective amplitudes are unchanged.|标定值已更新，当前路径振幅保持不变。
For single scattering, fix calibrated S₀² to fit N. Without calibration, the amplitude factor can be varied but does not determine N separately.|单散射配位数拟合需要固定标定 S₀²。未标定时可以调节振幅因子，但不能单独确定 N。
RMS of the weighted path signal over the current k interval|当前 k 区间内加权路径信号的均方根，不是贡献百分比
Fourier window exceeds the measured k range.|傅里叶变换窗口超出实测 k 范围。
Fourier window exceeds valid model k after ΔE₀. Adjust k limits or ΔE₀.|施加 ΔE₀ 后，傅里叶变换窗口超出模型有效 k 范围。请调整 k 区间或 ΔE₀。
Wait for the current spectrum calculation before exporting.|请等待当前谱计算完成后再导出。
Model|模型
Scattering paths|散射路径
Amplitude calibration|配位数与振幅标定
Local convergence reached|已达到局部收敛
Current best · not converged|当前最优结果 · 未收敛
Fit statistics|拟合统计
Parameter estimates|参数估计
Group interpretation|路径组解释
Parameter correlation matrix|参数相关矩阵
Approx. SE|近似标准误差
Conditional N|配位数 N（依赖固定 S₀²）
Group|路径组
Parameter|参数
Value|数值
Noise|噪声
Unavailable|不可用
Local linear approximation conditional on the selected structure, fixed preprocessing and noise model; excludes systematic errors.|所选结构、固定预处理与噪声模型条件下的局部线性误差估计，不包含系统误差。
S02 is not calibrated. SS amplitudes are N*S02; absolute coordination numbers are not reported.|S₀² 未标定，单散射路径组的振幅反映 N×S₀²，不报告绝对配位数。
The FEFF path set is truncated; assess path coverage and model adequacy.|FEFF 路径集合经过截断，请检查路径覆盖与模型适用性。
Approximate errors unavailable: incomplete convergence, active bounds, or singular covariance.|近似误差不可用：拟合未完全收敛、参数触及边界或协方差矩阵奇异。
Larch high-R estimate (15–30 angstrom)|Larch 高 R 区噪声估计（15–30 Å）
Standard error across identically processed repeat scans|相同预处理条件下重复扫描均值的标准误差
Structural interpretation uses the selected FEFF model and parameter constraints.|结构解释以所选 FEFF 模型和参数约束为前提。
`.trim().split('\n')){const i=row.indexOf('|');dict.set(row.slice(0,i),row.slice(i+1));}
for(const row of `
Absorption residual|吸收谱残差
Absorption spectrum|吸收谱
All parameters|全部参数
Atoms shown|显示的原子范围
Cartesian axes|笛卡尔坐标轴
Choose the fitting algorithm and ranges|设置拟合算法与区间
EXAFS oscillation|EXAFS 振荡
EXAFS residual|EXAFS 残差
Edit values, bounds and Vary / Fixed once in|数值、上下限和是否参与拟合均在此处设置：
Effective distance|有效距离
Export selected path contributions|导出所选路径的谱贡献
Filter scattering paths|筛选散射路径
Fourier transform|傅里叶变换
Half of the total scattering-path length; displayed value includes ΔR.|散射路径总长的一半，显示值已包含 ΔR。
Interactive atomic structure in an orthographic projection|采用正交投影的交互式原子结构
Language|语言
Ni metal · room temperature|金属镍 · 室温
Pt foil · room temperature|铂箔 · 室温
FeO powder · room temperature|FeO 粉末 · 室温
Saved comparison|已保存参数对照
Set parameter bounds and Vary / Fixed, select an algorithm, then Fit. Results contains the report. Project saves spectra, models and fit results together.|设置参数上下限和是否参与拟合，选择算法后开始拟合。在“结果”中查看报告；项目文件包含实验谱、结构模型和拟合结果。
Show only this path|单独显示此路径
Unit-cell edges of the imported periodic structure.|所导入周期结构的晶胞边框。
No periodic unit cell is available for this structure.|此结构不包含可显示的周期晶胞。
Workspace view|工作区视图
Single scattering|单散射
Multiple scattering|多重散射
Scientific terminology and sources|科学术语与参考来源
Use ordered, nonnegative k and R intervals; R ≤ 8 Å and 0.1 ≤ dk ≤ 4.|请设置有序的非负 k 与 R 区间；R 不超过 8 Å，dk 在 0.1 至 4 之间。
Current scattering paths|当前散射路径
Path|路径
Legs|散射段数
Reference distance (Å)|参考有效距离 (Å)
N × S₀² / MS scale|N × S₀² / 多重散射倍率
completed|计算完成
budget_exhausted|达到时间上限
cancelled|已停止
interrupted|计算中断
local|局部最小二乘
hybrid|贝叶斯搜索与局部精修
multistart|多起点最小二乘
differential_evolution|差分进化与局部精修
multistart_fallback|多起点备用搜索
Rank-deficient Jacobian: individual parameter errors are unavailable.|雅可比矩阵秩不足，无法分别估计参数误差。
Different initializations found materially different parameters with similar residuals.|不同初值给出了相近残差但明显不同的参数，请检查参数可辨识性。
Diagnostics did not complete.|诊断尚未完成。
Approximate parameter errors are conditional on the selected model and noise estimate.|参数近似误差依赖所选模型与噪声估计。
Larch high-R estimate: repeats have insufficient measurable variation|重复扫描差异不足，改用 Larch 高 R 区噪声估计
EXAFS Live · Fit report|EXAFS Live · 拟合报告
Free parameters|待优化参数数目
Evaluations|目标函数计算次数
Time / s|耗时 / 秒
Reduced χ²|约化 χ²
Parameters|参数
Parameter / scope|参数 / 作用范围
Lower|下限
Upper|上限
Unit|单位
State|状态
Fixed|固定
Vary|参与拟合
Spectrum and residual|谱与残差
Correlation matrix|相关矩阵
Diagnostics and noise|诊断与噪声
Settings and provenance|设置与数据来源
Unavailable for this result.|此结果未提供。
Current best result; convergence not established|当前最优结果，尚未确认收敛
Fit + fixed background|拟合结果与固定背景
Normalized absorption · E|归一化吸收谱 · E
Fourier transform · χ(R)|傅里叶变换 · χ(R)
R / Å, uncorrected for phase|R / Å，未经相位校正
Energy / eV|能量 / eV
The interval limits the number of independently determined parameters.|拟合区间决定可独立确定的参数数量。
No model or saved comparison is available.|尚无可用的模型或已保存参数对照。
Fits in R space use both real and imaginary components.|R 空间拟合同时使用实部和虚部。
Edit structure|编辑结构
FEFF path amplitude includes the reduction factor. Total phase is in radians. These are fixed scattering factors; χ(k) also depends on N, S₀², ΔE₀, ΔR and σ².|FEFF 路径振幅包含 FEFF 文件中的振幅缩减项，总相位以弧度表示。这些散射因子保持固定；χ(k) 还取决于 N、S₀²、ΔE₀、ΔR 和 σ²。
`.trim().split('\n')){const i=row.indexOf('|');dict.set(row.slice(0,i),row.slice(i+1));}
for(const row of `Bounded local least squares|有界局部最小二乘
Amplitude factor|振幅因子
Energy shift ΔE₀|能量修正 ΔE₀
Path length change ΔR|路径长度变化 ΔR
Mean-square relative displacement σ²|平均平方相对位移 σ²
Absorption · E|吸收谱 · E
Fourier transform · R|傅里叶变换 · R
`.trim().split('\n')){const i=row.indexOf('|');dict.set(row.slice(0,i),row.slice(i+1));}
for(const row of `Large R-factor (>0.05): inspect residual structure, path coverage and preprocessing. This is a heuristic adequacy flag, not a universal acceptance threshold.|R 因子大于 0.05，请检查残差结构、路径覆盖和预处理。这是经验提示，并非通用验收阈值。
Reduced chi-square >10: the stated noise does not explain the residual; review model mismatch and systematic errors.|约化 χ² 大于 10，当前噪声估计无法解释残差，请检查模型不匹配与系统误差。
The budget ended before any Bayesian candidate was evaluated; retained local/Sobol results.|时间上限在贝叶斯候选评估前已达到，保留局部与 Sobol 搜索结果。
More than 12 free parameters: using Sobol/multistart instead of GP optimization.|待优化参数超过 12 个，采用 Sobol 多起点搜索。
R-factor|R 因子
`.trim().split('\n')){const i=row.indexOf('|');dict.set(row.slice(0,i),row.slice(i+1));}
dict.set('FeO · room temperature','FeO · 室温');dict.set('At bound','达到边界');
dict.set('Kaiser window parameter dk','Kaiser 窗参数 dk');dict.set('Sine window extension dk (Å⁻¹)','正弦窗支撑延伸 dk (Å⁻¹)');
dict.set('Path amplitude factor','路径振幅倍率');dict.set('Current effective half-path length R = Reff + ΔR; Reff is the fixed FEFF reference value.','当前有效半路径长度 R = Reff + ΔR；Reff 是固定的 FEFF 参考路径半长。');
for(const row of `Objective|目标函数
Preparing calculation|正在准备计算
Waiting to start calculation|等待开始计算
Preparing scattering paths|正在整理散射路径
Reading the atomic structure|正在读取原子结构
Loading Bayesian optimizer|正在准备贝叶斯优化
Candidate local refinement|候选解局部精修
Complete|计算完成
Cancelled before execution.|已取消尚未执行的计算。
Fix an independently calibrated S02 before fitting coordination number.|拟合配位数前，请先固定独立标定的 S₀²。
Coordination bounds exceed supported path amplitude.|配位数上下限超出当前路径振幅的支持范围。
Use coordination or amplitude for a group, not both.|每个路径组只能选择配位数或振幅倍率一种参数化方式。
Coordination number requires a single-scattering group.|配位数参数仅适用于单散射路径组。
Repeat scans must share the merged energy grid for bad-point exclusion.|排除坏点时，重复扫描须与平均谱使用相同的能量网格。
`.trim().split('\n')){const i=row.indexOf('|');dict.set(row.slice(0,i),row.slice(i+1));}
dict.set('Processed experimental absorption. Attach a matching structure to compare a model.','实验吸收谱已完成预处理。添加匹配的结构后，可比较模拟谱。');
export function translate(text){if(language==='en')return text;if(/^R peak = /.test(text.trim()))return text.replace('R peak = ','参考傅里叶峰位置 = ');const s=text.trim(),direct=dict.get(s);if(direct)return text.replace(s,direct);
 if(s.startsWith('· Path group '))return text.replace('Path group ','路径组 ');
 if(/^FEFF model ready: \d+ paths/.test(s))return s.replace(/^FEFF model ready: (\d+) paths/,'FEFF 模型已就绪：$1 条路径').replace(' (cache reused)','（使用缓存）').replace(/\.$/,'。');
 if(s.startsWith('Correlated parameters (|r| ≥ 0.9):'))return '参数相关（|r| ≥ 0.9）：'+s.split(': ').slice(1).join(': ').split(', ').map(pair=>pair.split(' / ').map(translate).join(' / ')).join('，');
 if(s.startsWith('Running FEFF8L: '))return '正在计算 FEFF8L：'+({pot:'原子势',xsph:'相移',path:'散射路径',genfmt:'散射振幅',ff2x:'吸收谱',rdinp:'输入数据'}[s.slice(16)]??s.slice(16));if(/^Site \d+$/.test(s))return s.replace('Site ','位点 ');if(/^Path \d+$/.test(s))return text.replace('Path ','路径 ');if(/^Degeneracy /.test(s))return text.replace('Degeneracy ','简并度 ');if(/^R fit interval:/.test(s))return text.replace('R fit interval:','R 拟合区间：');if(s.includes(' · g')){const [label,suffix]=s.split(' · ');if(dict.has(label))return dict.get(label)+' · '+suffix;}
 if(/^(.*) · (Fixed|At bound)$/.test(s)){const match=s.match(/^(.*) · (Fixed|At bound)$/);return translate(match[1])+' · '+translate(match[2]);}if(/^Path group /.test(s))return s.replace('Path group ','路径组 ').replace(' · SS',' · 单散射').replace(' · MS',' · 多重散射');if(/^[\d.eE+-]+ s · \d+ evaluations$/.test(s))return s.replace(' s · ',' 秒 · ').replace(' evaluations',' 次计算');if(/^Fit \d+ · /.test(s))return s.replace('Fit ','拟合 ').replace('completed','已完成').replace('cancelled','已停止').replace('budget_exhausted','达到时限');
 if(s.startsWith('Strong parameter correlations'))return '参数高度相关（|r| ≥ 0.9）：'+s.split(': ').slice(1).join(': ').split(', ').map(pair=>pair.split(' / ').map(translate).join(' / ')).join('，');if(s.startsWith('Parameters at bounds: '))return '参数触及边界：'+s.slice(22).split(', ').map(translate).join('，');
 if(s.startsWith('Noise: '))return '噪声：'+translate(s.slice(7));if(s.startsWith('━ '))return '━ '+translate(s.slice(2));if(s.startsWith('Fourier transform · '))return s.replace('Fourier transform','傅里叶变换');if(s.startsWith('Residual · '))return s.replace('Residual','残差');if(s.startsWith('Fit: real and imaginary components in R space;'))return s.replace('Fit: real and imaginary components in R space;','拟合：R 空间实部与虚部；').replace('k weight','k 权重').replace('window','窗函数');
 if(/^Share (.+) across fit groups$/.test(s))return '拟合组共享'+translate(s.slice(6,-18));
 if(s.includes(' · Path group ')){const [label,n]=s.split(' · Path group ');return translate(label)+' · 路径组 '+n;}
 if(/^Fit (\d+) · (.+?) · (.+)$/.test(s))return s.replace(/^Fit (\d+) · (.+?) · (.+)$/,(_,n,status,date)=>'拟合 '+n+' · '+translate(status)+' · '+date);
 if(s.startsWith('Vary '))return '参与拟合：'+translate(s.slice(5));
 if(s.startsWith('Compare '))return '对照 '+translate(s.slice(8));
 if(/^\d+ file\(s\)/.test(s))return s.replace(/^(\d+) file\(s\).*$/, '已选择 $1 个文件，请核对列映射；该映射会逐一应用并验证。');
 if(s.startsWith('Header and first five data rows · '))return s.replace('Header and first five data rows · ','列名与前五行数据 · ');
 if(/^RMS k\^/.test(s))return s.replace('RMS ','均方根 ');
 if(/^(Hanning|Parzen|Welch|Sine|Kaiser–Bessel) ·/.test(s)){const [w,...rest]=s.split(' · ');return translate(w)+' · '+rest.join(' · ');}
 if(!s.includes(' raw points')&&/ · \d+ paths$/.test(s))return s.replace(/(\d+) paths$/,'$1 条路径');
 if(s.endsWith(' · Model ready'))return s.replace('Model ready','模型就绪');
 const patterns=[[/^Absorber · (.+)$/,(_,v)=>'吸收原子 · '+v],[/^Service ready · (.+)$/,(_,v)=>'服务就绪 · '+v],[/^Import (\d+) spectra$/,(_,n)=>'导入 '+n+' 条谱'],[/^Structure & FEFF · (.+)$/,(_,v)=>'结构与 FEFF · '+v],[/^Share (.+) across groups$/,(_,v)=>'各组共享 '+(dict.get(v)??v)],[/^Previously imported (.+)$/,(_,v)=>'已导入 '+v],[/^(\d+) legs · (.+)$/,(_,n,v)=>n+' 段 · '+(dict.get(v)??v)],[/^Show (feff\d+)$/,(_,v)=>'显示 '+v],[/^Value (.+)$/,(_,v)=>'数值 '+(dict.get(v)??v)],[/^Free (.+)$/,(_,v)=>'自由参数 '+v],[/^Lower bound (.+)$/,(_,v)=>'下限 '+v],[/^Upper bound (.+)$/,(_,v)=>'上限 '+v]];
 for(const [pattern,replacement]of patterns)if(pattern.test(s))return text.replace(s,s.replace(pattern,replacement));
 if(s.includes(' equivalent sites · '))return text.replace(' equivalent sites · ',' 个等效位点 · ');
 if(/^Preprocess · /.test(s))return text.replace('Preprocess · ','预处理 · ');
 if(/^Loaded /.test(s))return '已载入 '+translate(s.slice(7).replace(/\.$/,''))+'。';
 if(/^Task submitted for /.test(s))return '已提交计算任务：'+s.slice(19);
 if(/^EXAFS extracted for /.test(s))return '已提取 EXAFS：'+s.slice(20);
 if(s.includes(' raw points'))return text.replace(' edge',' 吸收边').replace(' raw points',' 个原始数据点').replace(' paths',' 条路径').replace('No structure required for preprocessing','预处理无需结构');
 if(s.startsWith('Worker '))return text.replace('Worker ','计算 ').replace(' paths',' 条路径');
 if(s.startsWith('Fit: complex R,'))return text.replace('Fit: complex R,','拟合：复数 R，');
 if(s.includes('geometry & source'))return text.replace('geometry & source','几何与来源');
 if(s.includes(' atoms · '))return text.replace(' atoms · ',' 个原子 · ').replace('strain ','应变 ').replace('reference geometry','参考几何').replace('Periodic','周期结构').replace('Finite cluster','有限原子簇');
 if(s.includes('FEFF model'))return text.replace('Cached FEFF model','已缓存 FEFF 模型').replace('FEFF model','FEFF 模型').replace('orientation averaged','取向平均');
 if(s.includes(' free parameters / ~'))return text.replace(' free parameters / ~',' 个自由参数 / 约 ').replace(' independent points.',' 个独立信息点。').replace('Reduce freedom before fitting.','请减少自由参数。').replace('The interval limits the number of independently determined parameters.','拟合区间决定可独立确定的参数数量。').replace('Larch recomputes the information limit on submission.','拟合时将核算独立信息点数量。').replace('More than 12 parameters: multistart strategy will be used.','参数超过 12 个，将采用多起点搜索。');
 return text;
}
export function installLanguage(){
 const select=document.querySelector('#language');language='en';select.value=language;
 const texts=new WeakMap(),attrs=new WeakMap();let queued=false;
 const skip=el=>el?.closest('script,style,pre,code,[data-user-text],.feff-input');
 function scan(){queued=false;observer.disconnect();installTermTips(language);document.documentElement.lang=language==='zh'?'zh-CN':'en';const walker=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);let node;
 while(node=walker.nextNode()){if(skip(node.parentElement))continue;const now=node.nodeValue,old=texts.get(node),source=old&&now===old.output?old.source:now,output=translate(source);texts.set(node,{source,output});if(now!==output)node.nodeValue=output;}
 for(const el of document.querySelectorAll('[title],[placeholder],[aria-label]')){if(skip(el))continue;let values=attrs.get(el)??{};for(const key of ['title','placeholder','aria-label']){if(!el.hasAttribute(key))continue;const now=el.getAttribute(key),old=values[key],source=old&&now===old.output?old.source:now,output=translate(source);values[key]={source,output};if(now!==output)el.setAttribute(key,output);}attrs.set(el,values);}
 for(const a of document.querySelectorAll('a[href]')){
 const path=a.getAttribute('href'),m=/^\.\/(fit-range|path-review|optimizer-review|science|handoff\/scientific-review)(?:-en)?\.html$/.exec(path);
 if(m)a.setAttribute('href','./'+m[1]+(language==='en'?'-en':'')+'.html');
 if(/^\.\/revision-0\.14\.6(?:-zh)?\.html$/.test(path))a.setAttribute('href','./revision-0.14.6'+(language==='zh'?'-zh':'')+'.html');
 }
 observer.observe(document.body,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['title','placeholder','aria-label']});}
 const observer=new MutationObserver(()=>{if(!queued){queued=true;requestAnimationFrame(scan);}});
 select.onchange=()=>{language=select.value;scan();};scan();
}

export function localizeHTML(html){if(language==='en'||typeof DOMParser==='undefined')return html;const doc=new DOMParser().parseFromString(html,'text/html'),walker=doc.createTreeWalker(doc.body,NodeFilter.SHOW_TEXT);let n;while(n=walker.nextNode())if(!n.parentElement.closest('pre,code,script,style'))n.textContent=translate(n.textContent);doc.title=translate(doc.title);doc.documentElement.lang='zh-CN';return '<!doctype html>'+doc.documentElement.outerHTML;}

for(const [en,zh] of [["Amplitude multiplier A", "振幅乘子 A"], ["Multiple-scattering amplitude multiplier A", "多重散射振幅乘子 A"], ["Fit amplitude as", "振幅的拟合参数"], ["Coordination number N · fixed S₀²", "配位数 N · 固定 S₀²"], ["Amplitude multiplier A · N not determined", "振幅乘子 A · 不确定 N"], ["S₀² value source", "S₀² 数值来源"], ["Assumed value", "假定值"], ["Reference calibration supplied", "已提供参比标定值"], ["Value source not recorded", "未记录数值来源"], ["Default 0.90", "默认 0.90"], ["Default S₀² = 0.90 is an initial assumption. Replace it with a reference-calibrated value when available. S₀² stays fixed while N is fitted.", "默认 S₀² = 0.90 为初始假定值，可替换为参比样品标定值。拟合 N 时 S₀² 保持固定。"], ["Set fixed S₀² to enable coordination-number fitting.", "设置固定 S₀² 后即可拟合配位数。"], ["S₀² is fixed. N can now be varied for each single-scattering group.", "S₀² 已固定，可分别拟合各单散射路径组的配位数 N。"], ["Advanced: vary a dimensionless amplitude multiplier without separating N and S₀². This does not fit the FEFF scattering function F_eff(k).", "高级方式：拟合无量纲振幅乘子，不分别确定 N 和 S₀²；这不是拟合 FEFF 散射振幅函数 F_eff(k)。"], ["Fix S₀² above to enable this parameter.", "请在上方固定 S₀²，以启用此参数。"], ["Reference structure coordination N₀", "参考结构配位数 N₀"], ["Set fixed S₀² to fit coordination numbers, or explicitly choose amplitude-multiplier fitting.", "请先设置固定 S₀² 后拟合配位数，或明确选择振幅乘子拟合方式。"], ["Fixed S₀² updated. Current curves are preserved; coordination numbers are recalculated.", "固定 S₀² 已更新。当前曲线保持不变，配位数已按新值换算。"], ["Structural interpretation", "结构参数解释"], ["Single-scattering shells", "单散射配位壳层"], ["Shell / path group", "配位壳层 / 路径组"], ["N is the average number of neighboring atoms represented by a single-scattering group. It need not be an integer.", "N 表示单散射路径组所对应的平均邻原子数，可以是非整数。"], ["Not evaluated — group excluded", "未计算：该组未参与模型"], ["Excluded from model", "未参与模型"], ["Not determined — fix S₀²", "尚未确定：需固定 S₀²"], ["Not evaluated — no complete fit result", "未计算：尚无完整拟合结果"], ["N depends on this fixed value and the selected structural model. Its reported standard error excludes uncertainty in S₀².", "N 依赖此固定值及所选结构模型；所报标准误差未计入 S₀² 自身的不确定度。"], ["Without a fixed S₀², N and S₀² cannot be separated from their amplitude product. Set S₀² using a reference, then fit N; no missing-data value is being reported here.", "未固定 S₀² 时，无法从振幅乘积中分别确定 N 与 S₀²。请用参比样品确定 S₀² 后拟合 N；这里并非缺少数据。"], ["Multiple-scattering paths", "多重散射路径"], ["A multiple-scattering path contains more than one scattering event. Its degeneracy counts equivalent routes, not neighboring atoms; a shell coordination number is not assigned.", "多重散射路径包含多次散射事件；其简并度表示等价散射路线数，不等于邻原子数，因此不直接赋予壳层配位数。"], ["Effective half-path length R (Å)", "有效半路径长度 R（Å）"], ["A multiplies the reference FEFF path contribution, including its degeneracy. It is not the FEFF scattering-amplitude function F_eff(k) and is fixed by default.", "A 乘于包含简并度的 FEFF 参考路径贡献；它不同于散射振幅函数 F_eff(k)，默认固定。"], ["Not evaluated", "未计算"], ["Fixed FEFF scattering functions for the reference path. These are not the fitted χ(k) envelope or the complete oscillation phase.", "以下为参考路径的固定 FEFF 散射函数，不是拟合后 χ(k) 的振幅包络或完整振荡相位。"], ["F_eff(k) = FEFF amplitude × FEFF reduction factor", "F_eff(k) = FEFF 振幅 × FEFF 折减因子"], ["δ(k) = central-atom phase shift + scattering phase shift", "δ(k) = 中心原子相移 + 散射相移"], ["The FEFF reduction factor is already included in F_eff(k). N, the fitted amplitude multiplier and fixed S₀² are not included in these plotted functions. The full χ(k) calculation additionally uses ΔE₀, ΔR, σ² and the mean free path.", "F_eff(k) 已包含 FEFF 折减因子。图中函数未乘入 N、拟合振幅乘子及外加的固定 S₀²；完整 χ(k) 计算还使用 ΔE₀、ΔR、σ² 和平均自由程。"], ["Effective scattering amplitude F_eff(k) (Å)", "有效散射振幅 F_eff(k)（Å）"], ["Total scattering phase shift δ(k) (rad)", "总散射相移 δ(k)（弧度）"], ["δ(k) is the sum of central-atom and scattering phase shifts; it does not include 2kR or fitted path-length and disorder corrections. The phase is shown continuously, without wrapping to ±π.", "δ(k) 为中心原子相移与散射相移之和，不包含 2kR 项及拟合路径长度、无序参数引入的修正。曲线保持连续相移，不折叠到 ±π。"], ["Fit not started", "拟合未开始"], ["Preparing fit", "正在准备拟合"], ["Submitting the selected spectrum and parameters.", "正在提交所选实验谱与拟合参数。"], ["Fit queued", "拟合已排队"], ["Fit in progress", "正在拟合"], ["Evaluating the model.", "正在计算模型并优化参数。"], ["Stopping fit", "正在停止拟合"], ["Waiting for the calculation to stop; the current best result will be retained.", "正在等待计算停止，将保留当前最佳结果。"], ["Fit failed", "拟合失败"], ["Review the error message and parameters before trying again.", "请查看错误提示并检查参数后重新拟合。"], ["Fit stopped", "拟合已停止"], ["Stopped by request. Any retained result is not a converged solution.", "已按要求停止；保留的结果不代表已经收敛。"], ["Fit result saved", "拟合结果已保存"], ["Review the saved result in Results before applying it.", "请在“结果”中检查保存的结果后再应用。"], ["Fit ended · not converged", "拟合已结束 · 未收敛"], ["Time limit reached. The current best result was retained.", "已达到计算时限，保留当前最佳结果。"], ["A current best result was retained; convergence was not established.", "已保留当前最佳结果，尚未确认收敛。"], ["Parameters changed", "参数已修改"], ["The curves show edited parameters. Run a new fit to update the result.", "曲线对应修改后的参数，重新拟合可更新结果。"], ["Fit completed", "拟合已完成"], ["Local convergence reached. Review residuals, uncertainties and parameter correlations.", "已达到局部收敛，请检查残差、不确定度与参数相关性。"], ["Preprocess a spectrum and attach a structure to fit.", "请先预处理实验谱并添加结构，再进行拟合。"], ["Select the parameters, then start fitting.", "选择参与拟合的参数后，点击“开始拟合”。"], ["Elapsed", "已用时"], ["Evaluations", "计算次数"], ["Fitting…", "拟合中…"], ["Fit again", "重新拟合"], ["Start fit", "开始拟合"], ["Stopping…", "停止中…"], ["Stop fit", "停止拟合"]])dict.set(en,zh);

dict.set('The parameters or fit range have changed. Run a new fit to update the result.','参数或拟合区间已改变，重新拟合可更新结果。');

dict.set('Fixed S₀² updated. N stays fixed; model amplitudes have been recalculated.','固定 S₀² 已更新。N 保持不变，模型振幅已重新计算。');
dict.set('The selected S₀² would exceed the supported amplitude bounds.','该 S₀² 会使振幅乘子超出支持的参数范围。');

dict.set('pre_edge','pre_edge（边前拟合）');dict.set('post_edge','post_edge（边后拟合）');
dict.set('Hide curve (display only)','隐藏曲线（仅改变显示，不影响拟合）');dict.set('Show curve (display only)','显示曲线（仅改变显示，不影响拟合）');
dict.set('Click a legend to show or hide its curve.','点击图例可显示或隐藏对应曲线。');

dict.set('Scattering order; 0 marks the absorbing atom. Arrows indicate path direction, not elapsed time.','散射顺序；0 表示吸收原子。箭头表示路径方向，不表示传播时间。');

for(const [en,zh] of [["Differential evolution + local refinement", "差分进化 + 局部精修"], ["L-SHADE + local refinement", "L-SHADE 自适应差分进化 + 局部精修"], ["jDE + local refinement", "jDE 自适应差分进化 + 局部精修"], ["CMA-ES + local refinement", "CMA-ES 协方差矩阵自适应进化 + 局部精修"], ["Particle swarm + local refinement", "粒子群优化 + 局部精修"], ["Genetic search + local refinement", "实数编码遗传算法 + 局部精修"], ["Sobol + multistart least squares", "Sobol 采样 + 多起点最小二乘"], ["Dual annealing + local refinement", "双重退火 + 局部精修"], ["Basin hopping + local refinement", "盆地跳跃 + 局部精修"], ["SHGO + local refinement", "SHGO 单纯形同调全局优化 + 局部精修"], ["DIRECT + local refinement", "DIRECT 矩形划分全局优化 + 局部精修"], ["Bayesian LogEI + local refinement", "贝叶斯优化 LogEI + 局部精修"], ["Trust-region Bayesian + local refinement", "信赖域贝叶斯优化 + 局部精修"], ["Single-start local least squares", "单起点局部最小二乘"], ["Time limit (s; 0 = unlimited)", "时限（秒；0 为不限制）"], ["Global search is followed by bounded least squares. The evaluation limit controls search effort; local refinement has a separate limit. Zero time limit allows the calculation to finish naturally. You can stop and retain the current best result.", "全局搜索后进行有界最小二乘精修。“全局计算次数”控制搜索量，局部精修另设次数上限。时限为 0 时，计算按算法条件结束；可随时停止并保留当前最佳结果。"], ["Self-adaptive differential evolution", "自适应差分进化"], ["Particle swarm", "粒子群搜索"], ["Genetic search", "遗传算法搜索"], ["CMA-ES search", "CMA-ES 搜索"], ["Dual annealing", "双重退火"], ["Basin hopping", "盆地跳跃"], ["SHGO search", "SHGO 搜索"], ["DIRECT search", "DIRECT 搜索"], ["L-SHADE search", "L-SHADE 搜索"], ["Trust-region Bayesian search", "信赖域贝叶斯搜索"]])dict.set(en,zh);

dict.set('Bayesian search with differential-evolution fallback','贝叶斯搜索（部分使用差分进化后备搜索）');dict.set('Trust-region Bayesian search with differential-evolution fallback','信赖域贝叶斯搜索（部分使用差分进化后备搜索）');dict.set('Initial exploration + local refinement','初始探索 + 局部精修');dict.set('No Bayesian candidate was evaluated; retained initial exploration and local refinement.','未完成贝叶斯候选点计算；结果来自初始探索与局部精修。');dict.set('GP fitting failed in some iterations; exploratory candidates were used. See search_details in the saved result.','部分迭代的高斯过程模型未能拟合，已使用探索候选点；详细信息已保存在结果中。');dict.set('Bayesian optimization used differential evolution after repeated GP failures.','高斯过程模型连续拟合失败后，已转用差分进化完成搜索。');

dict.set('Trust-region Bayesian','信赖域贝叶斯');

dict.set('Optimizer comparison and benchmarks','拟合算法比较与测评');

for(const [en,zh] of [['Global fit parameters','全局拟合参数'],['Show in structure','在三维结构中查看'],['Show this group in the structure','在三维结构中显示本组路径'],['Bounded variable projection + differential evolution','有界变量投影 + 差分进化'],['Variable projection','变量投影'],['Projected nonlinear search','变量投影非线性搜索']])dict.set(en,zh);

dict.set('The structure highlights representative FEFF routes; N counts neighbors in the shell.','三维结构高亮 FEFF 代表路径；N 表示壳层邻原子数，并非高亮路线条数。');

dict.set('Multiple-scattering routes do not define a shell coordination number.','多重散射路线不直接对应壳层配位数。');

dict.set('Version 0.14.1 validation','0.14.1 更新与验证记录');

for(const [en,zh] of [["Exit structure view", "退出路径组查看"], ["Close appearance", "关闭外观设置"], ["View the reference shell neighbors. Fitted N is an average, not a count of displayed spheres.", "查看参考配位壳层的邻原子。拟合 N 为平均配位数，不等于当前显示的球数。"], ["Representative multiple-scattering routes; route degeneracy is not coordination number.", "显示多重散射代表路线；路线简并度不是配位数。"], ["The full shell cannot be verified from this model. Only representative path atoms are highlighted.", "当前模型无法核实完整壳层，仅高亮代表路径上的原子。"], ["Reference neighbors N₀", "参考邻原子数 N₀"], ["Fitted average N", "当前平均配位数 N"], ["Relative coordination N / N₀", "相对配位数 N / N₀"], ["All reference neighbors are shown. Opacity indicates relative coordination; it does not identify individual vacancies.", "保留全部参考邻原子；透明度表示相对配位数，不代表具体空位位置。"], ["N exceeds the reference shell count. No extra atoms are inferred; check S₀² and the structural model.", "N 超过参考壳层原子数，不据此增加原子。请核查 S₀² 和结构模型。"], ["Column preset", "列设置预设"], ["Use the column assignments below", "使用下方列设置"], ["Save these column assignments as (optional)", "将此列设置保存为预设（可选）"], ["Symmetry-distinct absorber site", "非等效吸收位点"], ["equivalent sites", "个等效位点"], ["Symmetry", "对称性"], ["Position tolerance", "位置容差"], ["One representative per equivalent set; multiplicity refers to sites in the input structure, not coordination number.", "每组等效位点选择一个代表；等效位点数指输入结构中的位点数量，不是配位数。"], ["Symmetry could not be resolved; all sites remain selectable.", "未能可靠确定对称性，保留全部位点供选择。"], ["Model assumptions and convergence", "模型假设与收敛检查"], ["Scientific methods and interpretation", "科学方法与结果解释"], ["k → R Fourier transform", "k → R 傅里叶变换参数"]])dict.set(en,zh);

dict.set('Choose structure file','选择结构文件');dict.set('No file selected','尚未选择新文件');

dict.set('What is new in 0.14.3','0.14.3 更新说明');
for(const [en,zh] of [
 ['Wait for this spectrum’s current task or stop it first.','当前实验谱仍有计算任务，请等待完成或先停止计算。'],
 ['A task is already running for this spectrum.','当前实验谱已有计算任务正在运行。'],
 ['Spectrum preprocessing is in progress. Wait for it to finish or stop the calculation.','正在预处理实验谱，请等待完成或点击“停止计算”。'],
 ['FEFF calculation is in progress. Wait for it to finish or stop the calculation.','正在计算 FEFF 散射路径，请等待完成或点击“停止计算”。'],
 ['Fitting is in progress. Wait for it to finish or stop the fit.','正在拟合，请等待完成或点击“停止拟合”。'],
 ['Stopping calculation','正在停止计算'],['Preprocessing spectrum','正在预处理实验谱'],['Calculating FEFF paths','正在计算 FEFF 散射路径'],
 ['Submitting the calculation.','正在提交计算任务。'],['Waiting for the calculation to stop.','正在等待计算任务停止。'],
 ['Preprocessing and structure changes are available when this calculation finishes.','当前计算完成后，可继续预处理或修改结构。'],
 ['Stop calculation','停止计算'],['Stop requested. Waiting for the calculation to stop.','已请求停止，正在等待计算任务结束。'],
 ['Calculation stopped. Previous data have been retained.','计算已停止，原有数据已保留。']
])dict.set(en,zh);

dict.set('Current coordination N','当前平均配位数 N');
dict.set('Provided uncertainty in chi(k)','输入的 χ(k) 不确定度');
dict.set('FEFF model ready.','FEFF 模型已就绪。');
dict.set('Path group','路径组');
dict.set('Standard errors not reported.','未提供标准误差。');
dict.set('Correlation matrix not reported.','未提供相关系数矩阵。');
dict.set('Fit settings changed','拟合设置已修改');
dict.set('Current parameters or fit settings differ from the saved result.','当前参数或拟合设置与保存的结果不同。');
for(const [en,zh] of [
 ['See the error message.','请查看错误信息。'],['View the saved result in Results.','可在“结果”中查看已保存的结果。'],
 ['Time limit reached.','已达到设定的时间上限。'],['Fit ended','拟合已结束'],['Convergence not recorded.','未记录收敛状态。'],['Convergence not recorded','未记录收敛状态'],
 ['View parameters and residuals in Results.','可在“结果”中查看参数与残差。'],
 ['Spectrum preprocessing completed.','实验谱预处理已完成。'],['FEFF path calculation completed.','FEFF 散射路径计算已完成。'],
 ['Calculation stopped.','计算已停止。'],['Calculation failed.','计算失败。'],['Calculation interrupted.','计算已中断。'],
 ['Ready for calculation.','可开始计算。'],['Import a spectrum to start.','请先导入实验谱。'],['Not recorded','未记录'],['Modified since fit','拟合后已修改'],
 ['Reference calibration supplied by the user','参比标定值（用户提供）'],
 ['Jacobian rank is below the number of fitted parameters.','雅可比矩阵的秩小于拟合参数数目。']
])dict.set(en,zh);
for(const [en,zh] of [
 ['Fit notes','结果说明'],['Standard error','标准误差'],['Standard error from the local linear approximation.','由局部线性近似估计的标准误差。'],
 ['—: Standard error not reported.','—：未提供标准误差。'],['Near lower bound','下限附近'],['Near upper bound','上限附近'],
 ['Parameter uncertainties could not be separated.','参数不确定度无法分别估计。'],
 ['Fit uses a selected subset of FEFF paths.','拟合采用所选 FEFF 路径。'],['Multiple parameter sets have similar residuals.','多组参数得到相近的残差。'],
 ['Some Bayesian steps used exploratory samples.','部分贝叶斯搜索步骤采用探索采样。'],
 ['Search switched from Bayesian optimization to differential evolution.','搜索已从贝叶斯优化切换为差分进化。'],
 ['Search used initial sampling and local refinement.','搜索采用初始采样与局部优化。'],
 ['N is the mean coordination number for each single-scattering group.','N 表示各单散射路径组的平均配位数。'],
 ['Fix S₀² to report coordination numbers.','固定 S₀² 后可给出配位数。'],
 ['A scales the contribution of each multiple-scattering path group.','A 为各多重散射路径组贡献的振幅乘子。']
])dict.set(en,zh);

dict.set('Choose valid columns for the selected signal mode. The saved preset may refer to columns absent from this file.','请为当前信号模式选择有效数据列。所选预设可能引用了此文件中不存在的列。');

// Source-checked FEFF reference-path explanations.
for(const [en,zh] of [
 [
  "These curves describe the selected FEFF reference path. The main plots show its EXAFS contribution χ(k) after applying the model parameters.",
  "这些曲线描述所选 FEFF 参考路径的散射性质。主界面曲线显示应用模型参数后该路径的 EXAFS 贡献 χ(k)。"
 ],
 [
  "FEFF column definitions",
  "FEFF 数据列定义"
 ],
 [
  "The factor of 2 is already included in the central-atom phase column real[2*phc].",
  "中心原子相移列 real[2*phc] 已包含系数 2。"
 ],
 [
  "FEFF phase shift δ(k) (rad)",
  "FEFF 相移 δ(k)（rad）"
 ],
 [
  "Definitions and sources",
  "定义与来源"
 ],
 [
  "mag[feff] is the scattering-amplitude magnitude; red factor is the absorbing-atom reduction factor stored by FEFF. Their product is F_eff(k).",
  "mag[feff] 为散射振幅的模；red factor 为 FEFF 文件中的吸收原子振幅衰减因子。两者相乘得到 F_eff(k)。"
 ],
 [
  "δ(k) is the sum of the central-atom and scattering phase columns. The propagation term 2kR is added when calculating χ(k). The graph retains the phase branch stored by FEFF, without wrapping to ±π.",
  "δ(k) 为中心原子相移列与散射相移列之和。计算 χ(k) 时还需加入传播相位 2kR。图中沿用 FEFF 存储的相位分支，不折叠到 ±π。"
 ],
 [
  "In this application, the amplitude multiplier, or N with fixed S₀² for a single-scattering group, scales χ(k). ΔE₀, ΔR, σ² and the FEFF mean free path also enter that calculation. Adjusting these model parameters leaves the two reference functions unchanged.",
  "本软件通过振幅乘子，或单散射路径组的 N 与固定 S₀²，缩放 χ(k)。ΔE₀、ΔR、σ² 和 FEFF 平均自由程也参与 χ(k) 的计算。调整这些模型参数时，两条参考函数曲线保持不变。"
 ],
 [
  "The horizontal axis uses the FEFF energy origin. Curves use cubic-spline interpolation within the available FEFF range; the ΔE₀ shift is applied when calculating χ(k).",
  "横轴采用 FEFF 的能量零点。曲线在 FEFF 数据范围内进行三次样条插值；ΔE₀ 平移在计算 χ(k) 时施加。"
 ],
 [
  "Explanation prepared for EXAFS Live from the following sources.",
  "以下来源用于编写 EXAFS Live 的说明，文字经过整理。"
 ],
 [
  "Newville (2001): EXAFS analysis using FEFF and FEFFIT · Table 1",
  "Newville（2001）：使用 FEFF 和 FEFFIT 进行 EXAFS 分析 · 表 1"
 ],
 [
  "Larch: FEFF path data and the EXAFS equation",
  "Larch：FEFF 路径数据与 EXAFS 方程"
 ],
 [
  "Larch 2026.3.1: amplitude and phase definitions",
  "Larch 2026.3.1：振幅与相位定义"
 ],
 [
  "FEFF8.5L: output columns and units",
  "FEFF8.5L：输出列与单位"
 ]
])dict.set(en,zh);

for(const [en,zh] of [["Path signal RMS", "路径信号均方根"], ["χ · dimensionless", "χ · 无量纲"], ["Root mean square of k^w χj(k) over the current Fourier-transform k interval: sqrt(sum((k^w χj)^2) / M), where M is the number of sampled points. No window function is applied to this metric. It measures path-signal magnitude, not a percentage of the summed spectrum.", "当前傅里叶变换 k 区间内 k^w χj(k) 的均方根：sqrt(sum((k^w χj)^2) / M)，M 为采样点数。该指标不施加窗函数。它衡量路径信号的大小，不是总谱的贡献百分比。"]])dict.set(en,zh);

// Path inspection, Fourier coverage and parameter-set controls.
for(const [en,zh] of [
 [
  "Checkboxes show or hide paths. RMS values remain visible.",
  "勾选用于显示或隐藏路径，均方根数值始终显示。"
 ],
 [
  "Choose model groups",
  "选择参与计算的路径组"
 ],
 [
  "Show only this path in the plots and structure",
  "仅在曲线和结构中显示此路径"
 ],
 [
  "Half-path length",
  "半路径长"
 ],
 [
  "Total path length",
  "总路径长"
 ],
 [
  "Twice the effective half-path length, including ΔR.",
  "有效半路径长（含 ΔR）的两倍。"
 ],
 [
  "Mouse action",
  "鼠标操作"
 ],
 [
  "Read values",
  "读取数值"
 ],
 [
  "Choose what dragging does in a plot. Read values shows coordinates; box zoom selects an x interval; pan moves a zoomed view.",
  "选择图中鼠标操作：读取数值显示坐标；框选缩放选择横轴区间；平移用于移动已放大的视图。"
 ],
 [
  "Model curve",
  "模型曲线"
 ],
 [
  "Current parameters",
  "当前参数"
 ],
 [
  "Last fit parameters",
  "上次拟合参数"
 ],
 [
  "Saved parameter set",
  "已保存参数组"
 ],
 [
  "Saved parameter sets",
  "已保存参数组"
 ],
 [
  "Choose the parameter set used to draw the model and residual. The experimental spectrum stays the same.",
  "选择用于绘制模型和残差的参数组；实验谱保持不变。"
 ],
 [
  "Save the current model parameters to compare them later. This does not run a fit.",
  "保存当前模型参数，供之后绘图对比；此操作不执行拟合。"
 ],
 [
  "Parameter set saved. Choose it under Model curve to compare.",
  "参数组已保存，可在“模型曲线”中选择并对比。"
 ],
 [
  "Restore initial settings",
  "恢复初始设置"
 ],
 [
  "Restore this spectrum’s initial k interval, Hanning window, dk and k² weighting. Fitted parameters are preserved.",
  "恢复本谱的初始 k 区间、Hanning 窗、dk 和 k² 权重；保留拟合参数。"
 ],
 [
  "Initial Fourier-transform settings restored.",
  "已恢复初始傅里叶变换设置。"
 ],
 [
  "Measured k ends at",
  "实验数据 k 上限"
 ],
 [
  "Maximum k with this window",
  "当前窗口允许的 kmax 上限"
 ],
 [
  "Setting not applied. Previous curves are retained.",
  "未应用此设置，保留原曲线。"
 ],
 [
  "The window extends beyond the measured k range.",
  "窗口超出实验数据的 k 范围。"
 ],
 [
  "The window extends beyond the model range after ΔE₀.",
  "窗口超出施加 ΔE₀ 后的模型有效范围。"
 ],
 [
  "Atom numbering",
  "原子编号"
 ],
 [
  "Distinct atoms in this path",
  "按路径中的不同原子"
 ],
 [
  "Symmetry class (atom)",
  "等价类（类内原子号）"
 ],
 [
  "0 identifies the central absorber; repeated visits keep the same atom number.",
  "0 表示中心吸收原子；重复经过同一原子时沿用原编号。"
 ],
 [
  "0 is the central absorber. Each number identifies one distinct atom; repeated visits reuse that number. Arrows show scattering order.",
  "0 为中心吸收原子。不同数字对应不同原子，重复经过时沿用该原子编号。箭头表示散射顺序。"
 ],
 [
  "Original structure unavailable; showing distinct path atoms.",
  "原始结构不可用，显示路径中的原子编号。"
 ],
 [
  "Determining symmetry classes…",
  "正在确定对称等价类…"
 ],
 [
  "Class (atom): symmetry-equivalent class and distinct atom within it. 0 is the central absorber.",
  "类（原子号）：对称等价类及该类中具体原子的编号。0 为中心吸收原子。"
 ],
 [
  "Symmetry classes unavailable; showing distinct path atoms.",
  "对称等价类不可用，显示路径中的原子编号。"
 ],
 [
  "All selected paths are drawn. Shared segments use color bands. Click a number to highlight that path.",
  "显示所有选中路径，共用线段采用分色段表示。点击编号可突出对应路径。"
 ],
 [
  "Drag the lower-right corner to change plot height.",
  "拖动右下角可调整曲线图高度。"
 ],
 [
  "Increase plot height",
  "增大图高"
 ],
 [
  "Fit this parameter",
  "参与拟合"
 ],
 [
  "Multiple-scattering signal multiplier A",
  "多重散射信号倍率 A"
 ],
 [
  "A scales this group’s χ(k). It is not a coordination number or a percentage.",
  "A 缩放本组的 χ(k) 信号，不是配位数或贡献百分比。"
 ]
])dict.set(en,zh);

for(const [en,zh]of [["Global search trials", "全局搜索尝试次数"], ["Parameters to fit", "参与拟合的参数数"], ["Estimated independent information points", "独立信息点数（估计）"], ["Edit parameters in", "参数设置见"], ["Calculation log", "计算记录"], ["A scales this group’s χ(k).", "A 缩放本组的 χ(k) 信号。"]])dict.set(en,zh);

dict.set('Show paths','显示路径');

for(const [en,zh]of [["Read values shows the cursor coordinate and nearest curve value. Box zoom selects an x interval; Pan moves a zoomed view. Double-click or ↺ restores the axes.", "读取数值显示光标位置和最近曲线的值；框选缩放选择横轴区间；平移移动放大后的视图。双击或点击 ↺ 恢复坐标轴。"], ["All shows every path; Clear hides path curves. Choose model groups opens the calculation settings. Path signal RMS remains visible.", "全选显示全部路径，清空隐藏路径曲线。点击“选择参与计算的路径组”可设置模型。路径信号均方根保持显示。"], ["Select the parameters to fit and their bounds, then start fitting. Save the project to keep spectra, models and results.", "选定参与拟合的参数及边界，再开始拟合。保存项目可保留谱、模型和结果。"], ["Path browsing and fitting controls", "路径浏览与拟合设置说明"]])dict.set(en,zh);

for(const [en,zh] of [["N(M) · symmetry class (atom)", "N(M) · 等价类（原子号）"], ["N: symmetry class; M: atom within that class. 0: central absorber.", "N：对称等价类；M：类内原子号。0：中心吸收原子。"], ["Fit a dimensionless multiplier of the FEFF path signal.", "拟合 FEFF 路径信号的无量纲倍率。"], ["Save the current model parameters to compare them later.", "保存当前模型参数，以便随后比较。"], ["S₀² starts at 0.90. Enter a reference value when available; it stays fixed while N is fitted.", "S₀² 初始值为 0.90，可填写参比标定值；拟合 N 时保持固定。"], ["Absorption reconstructed from EXAFS and the experimental background.", "由 EXAFS 与实验背景重建的吸收谱。"], ["View the reference shell; opacity follows the fitted mean coordination.", "查看参考配位壳层；原子透明度随拟合的平均配位数变化。"], ["The graph uses the phase values stored by FEFF.", "图中采用 FEFF 保存的相位值。"]])dict.set(en,zh);

for(const [en,zh] of [["Representative multiple-scattering routes.", "多重散射的代表路径。"], ["Representative path atoms are highlighted.", "高亮显示代表路径中的原子。"], ["All reference neighbors are shown; opacity follows N / N₀.", "显示全部参考邻原子；透明度随 N / N₀ 变化。"], ["N exceeds the reference neighbor count.", "N 大于参考结构的邻原子数。"], ["One representative per symmetry class; the number shown is the class size in this structure.", "每个对称等价类列出一个代表位点；数量表示该类在此结构中的原子数。"], ["CIF: periodic structure. XYZ: one finite cluster, with coordinates in Å.", "CIF：周期结构。XYZ：单个有限团簇，坐标单位为 Å。"], ["XYZ must start with its atom count.", "XYZ 第一行应填写原子数。"], ["XYZ contains fewer atom rows than declared.", "XYZ 的原子行数少于首行声明的数量。"], ["XYZ contains multiple frames or extra atom rows. Export one structure per file.", "XYZ 包含多个构型或多余原子行。请将每个构型分别导出为一个文件。"], ["This XYZ declares periodic boundaries. Import a CIF for a periodic structure.", "该 XYZ 声明了周期边界。周期结构请使用 CIF 导入。"], ["Single-scattering groups", "单散射路径组"], ["N is the mean number of neighbors represented by each single-scattering group.", "N 表示各单散射路径组所对应的平均邻原子数。"]])dict.set(en,zh);

dict.set('Cu demonstration loaded.','铜箔示例已载入。');

for(const [en,zh] of [["Set RPATH at or below the cluster radius.", "请将 RPATH 设为不大于团簇半径的数值。"], ["δ(k) is the sum of the central-atom and scattering phase columns. The propagation term 2kR is added when calculating χ(k). The graph uses the phase values stored by FEFF.", "δ(k) 为中心原子相移与散射相移两列之和。计算 χ(k) 时加入传播项 2kR。图中采用 FEFF 保存的相位值。"]])dict.set(en,zh);

dict.set('What is new in 0.14.5','0.14.5 更新说明');

dict.set('What is new in 0.14.5','0.14.5 更新说明');

for(const [en,zh] of [["Groups for parameter fitting", "参与参数拟合的路径组"], ["Group selection", "路径组选择"], ["Peaks in the R fit interval", "傅里叶峰位于 R 拟合区间内"], ["Choose groups manually", "手动选择路径组"], ["N, ΔR and σ² apply to selected groups. ΔE₀ aligns all included paths.", "N、ΔR 和 σ² 应用于所选拟合组；ΔE₀ 用于所有计入总谱的路径。"], ["Other included groups retain their current N, ΔR and σ².", "其余计入总谱的路径组保持当前 N、ΔR 和 σ²。"], ["Reference FT peak (Å)", "参考傅里叶峰位置（Å）"], ["Fit interval and parameter scope", "拟合区间与参数范围"], ["Choose groups for parameter fitting", "选择参与参数拟合的路径组"], ["Select at least one path group for parameter fitting.", "请至少选择一个参与参数拟合的路径组。"], ["Select at least one enabled path group for parameter fitting.", "请至少选择一个已计入总谱的路径组参与参数拟合。"], ["Parameter group is outside the selected fit groups. Include it in the fit group selection first.", "该参数所属路径组尚未选入拟合范围，请先在拟合设置中选中该组。"], ["Fit parameter scope", "拟合参数的适用范围"], ["Energy shift, uniform strain and additional variance are shared across all components.", "能量位移、均匀应变和附加方差在所有组分间共享。"], ["The selected R interval determines the residual used for fitting.", "所选 R 区间决定用于拟合的残差。"], ["Shared fit parameters", "共享拟合参数"], ["Shared constraint", "共享约束计算值"], ["Group fit", "本组拟合值"], ["Reference structure", "参考结构值"], ["Fitted R interval", "本次拟合的 R 区间"], ["Real and imaginary parts", "实部与虚部"], ["Selected path groups", "所选路径组"], ["Shared ensemble parameters", "集合共享参数"], ["Share Path length change ΔR · Å across fit groups", "在所选拟合组间共享路径长度变化 ΔR · Å"], ["Share Mean-square relative displacement σ² · Å² across fit groups", "在所选拟合组间共享均方相对位移 σ² · Å²"], ["Share Amplitude multiplier A across fit groups", "在所选拟合组间共享振幅倍率 A"]])dict.set(en,zh);

for(const [en,zh] of [["More fit details", "更多拟合详情"], ["Advanced search settings", "高级搜索设置"], ["Automatic selection", "自动选择"], ["Shared ensemble parameters", "集合共享参数"], ["Other groups keep their current structural parameters.", "其余组保持当前结构参数。"], ["Shared across all configurations and absorber sites.", "在所有构型和吸收位点间共享。"], ["Curve files and fit reports can be exported separately.", "可分别导出曲线数据与拟合报告。"], ["S₀² is fixed while N is fitted for selected single-scattering groups.", "拟合所选单散射组的 N 时，S₀² 保持固定。"], ["Reference Fourier peak; calculated with the initial parameters.", "参考傅里叶峰位置，采用初始参数计算。"], ["The automatic selection uses reference Fourier peaks inside the chosen R interval.", "自动选择参考傅里叶峰位于所选 R 区间内的路径组。"], ["Detector corrections", "探测信号校正"], ["Import detector signals after any required dead-time or self-absorption correction.", "需要进行死时间或自吸收校正时，请导入已校正的探测信号。"]])dict.set(en,zh);

dict.set('Path group values','各路径组的参数值');dict.set('Project reopened.','项目已重新打开。');

for(const [en,zh] of Object.entries({"What is new in 0.14.6":"0.14.6 更新说明","Work mode": "工作模式", "Forward calculation": "正向计算", "Fit": "拟合", "Model parameters": "模型参数", "Model groups": "纳入模型的路径组", "Global parameters": "全局参数", "E/k/R overview": "E/k/R 联动", "Show difference": "显示差值", "Show fit residual": "显示拟合残差", "Absorption difference": "吸收谱差值", "Weighted χ(k) difference": "加权 χ(k) 差值", "R-space fit residual": "R 空间拟合残差", "R-space model difference": "R 空间模型差值", "Experiment − model": "实验 − 模型", "Current model": "当前模型", "Fitted model": "拟合模型", "Operation log": "操作日志", "Export text": "导出文本", "Export JSON": "导出 JSON", "All operations": "全部操作", "No recorded operations.": "暂无操作记录。", "The operation log could not be saved.": "操作日志未能保存。", "Fitted model parameters": "拟合模型参数", "Effective half-path length": "有效半路径长", "Fit run": "拟合记录", "Operation log and recovery": "操作日志与恢复", "Working with EXAFS Live": "EXAFS Live 使用说明"}))dict.set(en,zh);

dict.set('Amplitude parameter','振幅参数');

dict.set('Input atom indices; 0 marks the absorber.','采用导入文件中的原子序号，0 标记吸收原子。');

dict.set('Reconnecting','正在重新连接');

dict.set('FEFF reference half-path length','FEFF 参考结构的有效半路径长');dict.set('Fit interrupted','拟合已中断');
