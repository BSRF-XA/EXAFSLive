// English definitions traceable to Larch / Athena; Chinese entries are translations.
export const terms={
 'Coordination number N':['Number of neighbors in a single-scattering shell, conditional on fixed S₀² (default 0.90 is assumed). N and S₀² cannot be determined independently from amplitude alone.','单散射配位壳层的邻原子数，以固定 S₀² 为前提（默认 0.90 为假定值）。仅凭振幅不能独立确定 N 和 S₀²。'],
 'Path amplitude factor':['Multiplier of the FEFF reference-path amplitude. For single scattering this equals N S₀² / Nref; for multiple scattering it is a path multiplier.','FEFF 参考路径的振幅倍率。单散射为 N S₀² / Nref；多重散射为路径倍率。'],
 'Mean-square relative displacement σ² · Å²':['Second cumulant of path-length disorder. For single scattering: mean-square relative displacement along the bond; includes thermal and static disorder. The full FEFF equation also includes a phase correction.','路径长度无序的二阶累积量。单散射时为沿键方向的平均平方相对位移，包含热无序与静态无序；完整 FEFF 公式还包含相位修正。'],
 'Energy shift ΔE₀ · eV':['Global energy correction in the FEFF path calculation; distinct from preprocessing E₀ and experimental energy calibration.','FEFF 路径计算中的全局能量修正，不同于预处理的 E₀ 和实验能量校准。'],
 'Path length change ΔR · Å':['Change in effective half-path length. Shared ΔR scales with reference distance (uniform strain).','有效路径半长的变化量。共享 ΔR 按参考距离缩放，对应均匀应变。'],
 'Weighted χ RMS':['Root mean square of k^w χj(k) on the selected k interval. A signal magnitude, not a contribution percentage; paths interfere.','选定 k 区间内 k^w χj(k) 的均方根。表示信号大小，不是贡献百分比；路径间存在干涉。'],
 'Vary':['Optimize this parameter during fitting; unchecked means hold its value fixed.','在拟合中优化此参数；取消勾选则固定其值。'],
 'Window function':['Window applied to k-weighted χ(k) before the k→R Fourier transform. Uses Larch conventions.','在 k→R 傅里叶变换前施加于加权 χ(k) 的窗函数，遵循 Larch 约定。'],
 'Window taper dk (Å⁻¹)':['For Hanning, Parzen and Welch: edge taper width. Kaiser uses dk as its shape parameter. Sine uses the full support interval.','Hanning、Parzen、Welch：边缘过渡宽度。Kaiser 将 dk 作为形状参数；Sine 使用完整支撑区间。'],
 'Display radius (Å)':['Distance from the absorber used only for display. Limited to the calculated cluster; does not change FEFF paths.','仅用于显示的吸收原子中心截断半径。受已计算原子簇范围限制，不改变 FEFF 路径。'],
 'R minimum (Å)':['Lower boundary of the complex-R fitting interval. Drag in the R plot after selecting the interval tool. R is not phase corrected.','复数 R 空间拟合区间下限。可用 R 图的区间工具拖动选择；R 未经相位校正。'],
 'R maximum (Å)':['Upper boundary of the complex-R fitting interval. The real and imaginary residuals are fitted together.','复数 R 空间拟合区间上限。拟合同时使用实部和虚部残差。'],
 'k weight':['Power w in k^wχ(k): 1, 2 or 3. Changes display and Fourier weighting, not background extraction settings.','k^wχ(k) 中的指数 w：1、2 或 3。改变显示与傅里叶权重，不改变背景提取设置。'],
 'Rbkg (Å)':['AUTOBK background spline cutoff in R space; separates slowly varying atomic background from EXAFS.','AUTOBK 在 R 空间的背景样条截断尺度，用于区分缓变原子背景与 EXAFS。'],
 'Fixed S₀²':['Passive-electron amplitude reduction factor calibrated from an appropriate reference with known coordination. Held fixed when fitting N.','由已知配位的适当参比样品标定的多电子振幅缩减因子。拟合 N 时保持固定。']
};
Object.assign(terms,{
 'Kaiser window parameter dk':['Larch Kaiser–Bessel dk controls the Bessel shape and the sampled support convention; it is not a Hanning edge taper.','Larch Kaiser–Bessel 的 dk 控制贝塞尔窗形状及其离散支撑约定，不应解释为 Hanning 窗的边缘过渡宽度。'],
 'Sine window extension dk (Å⁻¹)':['Extends the sine-window support by dk/2 at each end of the selected k interval.','在所选 k 区间两端各延伸 dk/2，构成正弦窗的支撑范围。'],
 'R-factor':['Squared residual divided by squared data in the fitted complex-R interval.','拟合复数 R 区间内的残差平方和与数据平方和之比。'],
 'Reduced χ²':['Noise-weighted χ² divided by the independent-data degrees of freedom.','噪声加权 χ² 除以独立信息点对应的自由度。'],
 'χ²':['Noise-weighted sum of squared residuals, with Larch information-point scaling.','采用 Larch 独立信息点缩放约定的噪声加权残差平方和。'],
 'Independent points':['Larch information estimate from the selected k and R intervals; not the number of sampled points.','由所选 k 与 R 区间计算的 Larch 独立信息点估计，并非采样点数。'],
 'Approx. SE':['Standard error estimated from the local covariance of fitted parameters.','由拟合参数的局部协方差估计得到的标准误差。'],
 'Parameter correlation matrix':['Pairwise correlation of the local fitted parameter uncertainties.','局部参数误差估计的两两相关系数。'],
 'E₀ (eV)':['Absorption threshold used to convert energy to photoelectron wavenumber.','将能量换算为光电子波数所用的吸收阈值能量。'],
 'E₀ (eV), blank = auto':['Absorption threshold for k(E); leave blank for automatic estimation.','k(E) 换算所用的吸收阈值能量；留空时自动估计。'],
 'Energy calibration shift (eV)':['Constant offset applied to all experimental energies before processing.','预处理前统一加到实验能量上的常数偏移。'],
 'Pre-edge start (relative eV)':['Start of the pre-edge fitting interval, relative to E₀.','边前拟合区间的起点，填写相对于 E₀ 的能量差。'],
 'Pre-edge end (relative eV)':['End of the pre-edge fitting interval, relative to E₀.','边前拟合区间的终点，填写相对于 E₀ 的能量差。'],
 'Normalization start (relative eV)':['Start of the post-edge normalization interval, relative to E₀.','相对于 E₀ 的边后归一化拟合区间起点。'],
 'Normalization end (relative eV)':['End of the post-edge normalization interval, relative to E₀.','相对于 E₀ 的边后归一化拟合区间终点。'],
 'Normalization order':['Degree of the polynomial fitted above the absorption edge.','吸收边后归一化拟合使用的多项式阶数。'],
 'Background k start (Å⁻¹)':['Lower k boundary for AUTOBK spline optimization.','AUTOBK 背景样条优化的 k 下限。'],
 'Background k end (Å⁻¹)':['Upper k boundary for AUTOBK spline optimization.','AUTOBK 背景样条优化的 k 上限。'],
 'Background k weight':['k exponent used inside AUTOBK; independent of the display and fitting weight.','AUTOBK 内部使用的 k 权重指数，与显示和拟合权重独立。'],
 'Background taper dk':['Hanning taper width used inside AUTOBK, in Å⁻¹.','AUTOBK 内部 Hanning 窗的过渡宽度，单位 Å⁻¹。'],
 'Endpoint count':['Number of low- and high-k points constrained by the spline endpoint clamps.','背景样条端点约束使用的低 k 与高 k 数据点数。'],
 'Low-k clamp':['Weight of the AUTOBK low-k endpoint constraint.','AUTOBK 低 k 端点约束的权重。'],
 'High-k clamp':['Weight of the AUTOBK high-k endpoint constraint.','AUTOBK 高 k 端点约束的权重。'],
 'k minimum (Å⁻¹)':['Lower Fourier-transform boundary in photoelectron wavenumber.','光电子波数空间中的傅里叶变换区间下限。'],
 'k maximum (Å⁻¹)':['Upper Fourier-transform boundary; the full window must lie within data and FEFF coverage.','傅里叶变换区间上限；完整窗口须在实验与 FEFF 有效范围内。'],
 'Cluster radius (Å)':['Radius of the atom cluster constructed around the selected absorber for FEFF.','以选定吸收原子为中心构建 FEFF 计算原子簇的半径。'],
 'Maximum half-path length RPATH (Å)':['Maximum effective half-length searched by the FEFF path finder.','FEFF 路径搜索允许的最大有效半路径长度。'],
 'Maximum legs NLEG':['Maximum number of scattering-route segments; two legs corresponds to single scattering.','散射路线允许的最大段数；两段对应单散射。'],
 'Maximum paths':['Maximum retained paths, sorted by effective distance; not a contribution threshold.','按有效距离排序后保留的最大路径数，并非贡献强度阈值。'],
 'FEFF k maximum (Å⁻¹)':['Upper FEFF calculation wavevector; must cover the experimental Fourier window after ΔE₀.','FEFF 计算波数上限，须覆盖经 ΔE₀ 修正后的实验傅里叶窗口。'],
 'Magnitude':['Absolute value of complex χ(R). Magnitudes of different paths do not add linearly.','复数 χ(R) 的模。不同路径的模不能线性相加。'],
 'Real part':['Real component of the complex Fourier transform.','复数傅里叶变换的实部。'],
 'Imaginary part':['Imaginary component of the complex Fourier transform.','复数傅里叶变换的虚部。'],
 'Pre-edge baseline':['Baseline fitted before the absorption edge and subtracted during normalization.','吸收边前拟合的基线，归一化时予以扣除。'],
 'Atomic background μ₀(E)':['Smooth atomic background estimated by AUTOBK; the normalized view subtracts the pre-edge baseline and divides by the edge step.','AUTOBK 估计的平滑原子背景；归一化视图会扣除边前拟合曲线并除以边跃。'],
 'Post-edge normalization polynomial':['Post-edge fit used with the pre-edge baseline to estimate the edge step.','边后多项式拟合，与边前拟合曲线共同确定边跃。'],
 'Search strategy':['Method for finding bounded least-squares parameters; global search is followed by local refinement.','搜索有界最小二乘参数的方法；全局搜索后进行局部精修。'],
 'Budget (seconds)':['Maximum optimization time, in seconds. Reaching it does not imply convergence.','优化允许的最长时间，单位秒。达到时限不代表已收敛。'],
 'Random seed':['Seed for reproducible randomized search initialization.','随机搜索初始化使用的种子，用于复现实验。'],
 'Maximum global evaluations':['Maximum global objective evaluations before local refinement.','局部精修前允许的全局目标函数计算次数。']
});
for(const [alias,key]of Object.entries({'Energy shift (eV)':'Energy calibration shift (eV)','E₀ (eV; blank = auto)':'E₀ (eV), blank = auto','Pre-edge start (eV)':'Pre-edge start (relative eV)','Pre-edge end (eV)':'Pre-edge end (relative eV)','Normalization start (eV)':'Normalization start (relative eV)','Normalization end (eV)':'Normalization end (relative eV)','Normalization polynomial degree':'Normalization order','FT k start (Å⁻¹)':'k minimum (Å⁻¹)','FT k end (Å⁻¹)':'k maximum (Å⁻¹)','Taper dk (Å⁻¹)':'Window taper dk (Å⁻¹)'}))terms[alias]=terms[key];
Object.assign(terms,{
 'FT window taper width dk (Å⁻¹)':['For Hanning, Parzen and Welch, dk is the 0-to-1 transition width around each k boundary. The transitions span kmin ± dk/2 and kmax ± dk/2. It is not the k sampling step.','对 Hanning、Parzen 和 Welch 窗，dk 是每端从 0 到 1 的过渡宽度。过渡区分别为 kmin ± dk/2 和 kmax ± dk/2；它不是 k 采样步长。'],
 'Background window taper dk (Å⁻¹)':['Width of the Hanning-window edge transition used by AUTOBK while determining the background.','AUTOBK 求取背景时使用的 Hanning 窗边缘过渡宽度。'],
 'Points per end for clamping':['Number of χ(k) samples at each end used by the endpoint penalty. Zero disables both endpoint penalties.','χ(k) 两端分别用于端点约束的数据点数；填 3 表示每端 3 点，填 0 关闭两端约束。'],
 'Low-k clamp weight':['Multiplier of the low-k endpoint penalty. Zero disables it; larger values give it more weight.','低 k 端约束项的权重。0 表示关闭；数值越大，该约束项在背景求解中的权重越大。'],
 'High-k clamp weight':['Multiplier of the high-k endpoint penalty. Zero disables it; larger values give it more weight.','高 k 端约束项的权重。0 表示关闭；数值越大，该约束项在背景求解中的权重越大。'],
 'Exclude energy ranges (eV)':['Exclude samples using their original imported energies, including both range endpoints. This selection is applied before the energy shift.','按导入时的原始能量剔除数据点，包含区间两端。先剔除这些点，再施加能量平移。']
});
for(const [alias,key]of Object.entries({'Pre-edge start (E − E₀, eV)':'Pre-edge start (relative eV)','Pre-edge end (E − E₀, eV)':'Pre-edge end (relative eV)','Post-edge start (E − E₀, eV)':'Normalization start (relative eV)','Post-edge end (E − E₀, eV)':'Normalization end (relative eV)','Post-edge polynomial degree':'Normalization order','Background k-weight exponent':'Background k weight'}))terms[alias]=terms[key];
export function installTermTips(language){for(const el of document.querySelectorAll('label,summary,.path-columns span,.metric span,th,option,[data-term],#series-legend span')){const text=(el.firstChild?.nodeType===Node.TEXT_NODE?el.firstChild.textContent:el.textContent).trim();const key=Object.keys(terms).find(k=>text===k||text.startsWith(k+' ·'));if(key){el.dataset.term=key;el.title=terms[key][language==='zh'?1:0];}}for(const el of document.querySelectorAll('[data-term]'))el.title=(terms[el.dataset.term]?.[language==='zh'?1:0]??el.title)+(el.dataset.termContext?' '+el.dataset.termContext:'');}
export const sources=[['Larch FEFF paths','https://xraypy.github.io/xraylarch/xafs_feffpaths.html'],['Larch Fourier transforms','https://xraypy.github.io/xraylarch/xafs_fourier.html'],['Larch FEFFIT','https://xraypy.github.io/xraylarch/xafs_feffit.html'],['Artemis path parameters','https://bruceravel.github.io/demeter/documents/Artemis/path/pathparams.html'],['Athena k weighting','https://bruceravel.github.io/demeter/aug/ui/kweight.html'],['Larch normalization','https://xraypy.github.io/xraylarch/xafs_preedge.html']];

terms['Amplitude multiplier A']=terms['Path amplitude factor'];
terms['Multiple-scattering amplitude multiplier A']=['Dimensionless scale multiplying the reference multiple-scattering path. It includes amplitude normalization and is not a shell coordination number.','乘于多重散射参考路径的无量纲振幅系数，包含振幅归一化作用，不是壳层配位数。'];
terms['Fixed S₀²']=['Amplitude reduction factor held fixed while fitting N. Default 0.90 is an assumption, not a reference calibration. The N standard error does not include uncertainty in S₀².','拟合 N 时保持固定的振幅缩减因子。默认 0.90 是假定值，并非参比标定结果；N 的标准误差不包含 S₀² 自身的不确定度。'];
terms['S₀² value source']=['Records whether S₀² is assumed or supplied from a reference calibration; does not change the numerical model.','记录 S₀² 来自假定还是参比标定，不改变数值模型。'];

terms.pre_edge=['Larch pre_edge: the fitted pre-edge curve used for pre-edge subtraction and edge-step determination.','对应 Larch 的 pre_edge：由边前区间拟合得到的曲线，用于边前扣除及边跃确定。'];
terms.post_edge=['Larch post_edge: the post-edge normalization curve. Combined with pre_edge at E₀ to determine the edge step; it is distinct from normalized μ(E).','对应 Larch 的 post_edge：由边后区间拟合得到的归一化参考曲线，与 pre_edge 在 E₀ 处的差用于确定边跃；它不同于归一化后的 μ(E)。'];

terms['Time limit (s; 0 = unlimited)']=['Maximum wall time; 0 disables the time limit. Evaluation and convergence conditions still apply.','允许的最长计算时间；0 表示不限制时间，仍按计算次数和收敛条件结束。'];

delete terms['Pre-edge baseline'];delete terms['Post-edge normalization polynomial'];delete terms['Budget (seconds)'];

terms['Standard error']=terms['Approx. SE'];

terms['Multiple-scattering signal multiplier A']=['With all other parameters fixed, A multiplies this group’s χ(k). A = 0.7032 means 0.7032 times its A = 1 signal, not 70.32% of the total spectrum. The model applies A once; it does not multiply this value by S₀² again.','保持其他参数不变，A 将本组 χ(k) 整体缩放。A = 0.7032 表示 A = 1 时信号的 0.7032 倍，不是总谱的 70.32%。计算中仅乘一次 A，不再将该值额外乘以 S₀²。'];
terms['Half-path length']=['Half the total scattering-path length. For single scattering, this equals the absorber–scatterer distance.','整条散射路径总长度的一半。对于单散射，等于吸收原子到散射原子的距离。'];

terms['Global search trials']=['Maximum parameter combinations evaluated in global search. For example, 24 means up to 24 global trials, not 24 seconds. Initial and subsequent local least-squares steps are additional. A time limit can stop the search earlier. This setting is unused for single-start local fitting.','全局搜索最多评估的参数组合数。例如 24 表示最多尝试 24 组，不是 24 秒。初始及后续局部最小二乘另行计算；达到时间上限可提前结束。单起点局部拟合不使用此设置。'];
terms['Time limit (s; 0 = unlimited)']=['Time limit for the complete parameter search, including local refinement. 0 disables the time limit. At the limit, the best result found is retained; finishing a calculation and preparing results may take additional time.','整次参数搜索的时间上限，包含局部优化。0 表示不限制时间。到时保留已找到的最佳结果；完成正在进行的计算及整理结果可能略有延时。'];
terms['Estimated independent information points']=['Larch estimate: N_ind = 1 + 2 Δk ΔR / π, using the displayed fit intervals. This is an information estimate, not the number of measured samples, and need not be an integer.','采用 Larch 估计式：N_ind = 1 + 2 Δk ΔR / π，Δk、ΔR 由下方拟合区间计算。这是独立信息量的估计，不是实验采样点数，因此可以是小数。'];

// Definitions reviewed against the calculation in 0.14.4.
Object.assign(terms,{
 "Coordination number N": [
  "Mean number of neighbors represented by this single-scattering group. Fitted with the selected fixed S₀².",
  "该单散射路径组对应的平均邻原子数，使用所选固定 S₀² 进行拟合。"
 ],
 "Weighted χ RMS": [
  "Root mean square of the weighted path signal over the selected k interval.",
  "所选 k 区间内加权路径信号的均方根。"
 ],
 "Display radius (Å)": [
  "Radius around the absorber used to select displayed atoms from the calculated cluster.",
  "从已计算原子簇中选取显示原子的中心截断半径。"
 ],
 "k weight": [
  "Exponent w in kʷχ(k), used for the plotted signal and the Fourier transform.",
  "kʷχ(k) 中的指数 w，用于曲线显示和傅里叶变换。"
 ],
 "Kaiser window parameter dk": [
  "Larch Kaiser–Bessel shape parameter; also sets the support extension at each end.",
  "Larch Kaiser–Bessel 窗的形状参数，同时决定窗在两端的延伸范围。"
 ],
 "Maximum paths": [
  "Maximum number of retained FEFF paths, ordered by half-path length.",
  "按路径半长排序后保留的 FEFF 路径数上限。"
 ],
 "Magnitude": [
  "Magnitude of the complex Fourier transform χ(R).",
  "复数傅里叶变换 χ(R) 的模。"
 ],
 "FT window taper width dk (Å⁻¹)": [
  "For Hanning, Parzen and Welch: width of each edge transition, spanning kmin ± dk/2 and kmax ± dk/2.",
  "对 Hanning、Parzen 和 Welch 窗：两端过渡区的宽度，范围分别为 kmin ± dk/2 和 kmax ± dk/2。"
 ],
 "Multiple-scattering amplitude multiplier A": [
  "Dimensionless multiplier of the reference multiple-scattering signal.",
  "多重散射参考信号的无量纲倍率。"
 ],
 "Multiple-scattering signal multiplier A": [
  "A scales this group’s χ(k). For example, A = 0.7032 gives 0.7032 times its signal at A = 1.",
  "A 缩放本组的 χ(k)。例如 A = 0.7032 时，信号为 A = 1 时的 0.7032 倍。"
 ],
 "Fixed S₀²": [
  "Amplitude reduction factor held fixed while fitting N. The initial value is 0.90; a reference-calibrated value can be entered.",
  "拟合 N 时固定的振幅缩减因子。初始值为 0.90，可填写参比标定值。"
 ],
 "S₀² value source": [
  "Source of the chosen S₀²: assumed value or reference calibration.",
  "所选 S₀² 的来源：假定值或参比标定。"
 ],
 "Global search trials": [
  "Maximum parameter combinations evaluated by the global search. Local least-squares refinement has its own evaluation limit.",
  "全局搜索最多评估的参数组合数。局部最小二乘精修使用单独的次数上限。"
 ],
 "post_edge": [
  "Post-edge normalization curve; its difference from pre_edge at E₀ determines the edge step.",
  "边后归一化参考曲线；与 pre_edge 在 E₀ 处的差用于确定边跃。"
 ]
});

terms['Mean-square relative displacement σ² · Å²']=['Variance of the effective half-path length. For single scattering, it is the mean-square relative displacement along the bond, including static and thermal disorder.','有效半路径长度的方差。单散射时为沿键方向的平均平方相对位移，包含静态无序与热无序。'];
