/* tslint:disable */
/* eslint-disable */
/**
 * 
 * @export
 * @interface AnalyzeResponse
 */
export interface AnalyzeResponse {
    /**
     * 
     */
    tyreId: string;
    /**
     * 
     */
    position: TyrePosition;
    /**
     * 
     */
    vehicleId: string;
    /**
     * 
     */
    data: TyreAnalysisDto;
    /**
     * 
     */
    missing: Array<MissingField>;
}


/**
 * 
 * @export
 * @interface DotCodeDto
 */
export interface DotCodeDto {
    /**
     * 
     */
    week?: number | null;
    /**
     * 
     */
    year?: number | null;
}
/**
 * 
 * @export
 * @interface FindingDto
 */
export interface FindingDto {
    /**
     * 
     */
    kind: string;
    /**
     * 
     */
    text: string;
    /**
     * 
     */
    timestampSec: number;
    /**
     * 
     */
    severity?: string | null;
    /**
     * 
     */
    framePath?: string | null;
}
/**
 * 
 * @export
 * @interface HTTPValidationError
 */
export interface HTTPValidationError {
    /**
     * 
     */
    detail?: Array<ValidationError>;
}
/**
 * 
 * @export
 * @interface LocationInner
 */
export interface LocationInner {
}

/**
 * 
 * @export
 */
export const MissingField = {
    width: 'width',
    aspectRatio: 'aspectRatio',
    construction: 'construction',
    rimDiameter: 'rimDiameter',
} as const;
export type MissingField = typeof MissingField[keyof typeof MissingField];

/**
 * 
 * @export
 * @interface RegisterVehicleResponse
 */
export interface RegisterVehicleResponse {
    /**
     * 
     */
    id: string;
    /**
     * 
     */
    vehicle: VehicleDto;
}
/**
 * 
 * @export
 * @interface ReportAcceptedResponse
 */
export interface ReportAcceptedResponse {
    /**
     * 
     */
    reportId: string;
    /**
     * 
     */
    status: string;
    /**
     * 
     */
    emailTo: string;
    /**
     * 
     */
    message: string;
}
/**
 * 
 * @export
 * @interface ReportStatusResponse
 */
export interface ReportStatusResponse {
    /**
     * 
     */
    reportId: string;
    /**
     * 
     */
    status: string;
    /**
     * 
     */
    vehicleId?: string | null;
    /**
     * 
     */
    kilometers?: number | null;
    /**
     * 
     */
    findings: Array<FindingDto>;
    /**
     * 
     */
    transcript: string;
    /**
     * 
     */
    emailTo?: string | null;
    /**
     * 
     */
    emailSent: boolean;
    /**
     * 
     */
    pdfReady: boolean;
    /**
     * 
     */
    videoUrl?: string | null;
    /**
     * 
     */
    videoUploaded: boolean;
    /**
     * True when POST .../reports/{reportId} can be called
     */
    canGenerateReport: boolean;
    /**
     * 
     */
    error?: string | null;
    /**
     * 
     */
    createdAt: string;
    /**
     * 
     */
    updatedAt: string;
    /**
     * 
     */
    extras?: { [key: string]: any; };
}
/**
 * 
 * @export
 * @interface TreadDepthDto
 */
export interface TreadDepthDto {
    /**
     * 
     */
    inner?: number | null;
    /**
     * 
     */
    center?: number | null;
    /**
     * 
     */
    outer?: number | null;
}
/**
 * 
 * @export
 * @interface TyreAnalysisDto
 */
export interface TyreAnalysisDto {
    /**
     * 
     */
    brand?: string | null;
    /**
     * 
     */
    model?: string | null;
    /**
     * 
     */
    width?: number | null;
    /**
     * 
     */
    aspectRatio?: number | null;
    /**
     * 
     */
    construction?: string | null;
    /**
     * 
     */
    rimDiameter?: number | null;
    /**
     * 
     */
    loadIndex?: number | null;
    /**
     * 
     */
    speedIndex?: string | null;
    /**
     * 
     */
    dot?: DotCodeDto | null;
    /**
     * 
     */
    treadDepth?: TreadDepthDto;
    /**
     * 
     */
    recommendations?: Array<string>;
}

/**
 * 
 * @export
 */
export const TyrePosition = {
    FRONT_LEFT: 'FRONT_LEFT',
    FRONT_RIGHT: 'FRONT_RIGHT',
    REAR_LEFT: 'REAR_LEFT',
    REAR_RIGHT: 'REAR_RIGHT',
    SPARE: 'SPARE',
} as const;
export type TyrePosition = typeof TyrePosition[keyof typeof TyrePosition];

/**
 * 
 * @export
 * @interface TyreRecordResponse
 */
export interface TyreRecordResponse {
    /**
     * 
     */
    tyreId: string;
    /**
     * 
     */
    position: TyrePosition;
    /**
     * 
     */
    vehicleId: string;
    /**
     * 
     */
    data: TyreAnalysisDto;
    /**
     * 
     */
    missing: Array<MissingField>;
    /**
     * 
     */
    createdAt: string;
    /**
     * 
     */
    updatedAt: string;
}


/**
 * 
 * @export
 * @interface ValidationError
 */
export interface ValidationError {
    /**
     * 
     */
    loc: Array<LocationInner>;
    /**
     * 
     */
    msg: string;
    /**
     * 
     */
    type: string;
    /**
     * 
     */
    input?: any | null;
    /**
     * 
     */
    ctx?: object;
}
/**
 * Public vehicle payload (APIVehiculo-shaped tech data + recognition tyre stubs).
 * 
 * Homologated plate-API tire catalogs are never included; `tires` are our stubs.
 * @export
 * @interface VehicleDto
 */
export interface VehicleDto {
    /**
     * 
     */
    plate: string;
    /**
     * 
     */
    country?: string | null;
    /**
     * 
     */
    brand?: string | null;
    /**
     * 
     */
    model?: string | null;
    /**
     * 
     */
    modelEn?: string | null;
    /**
     * 
     */
    version?: string | null;
    /**
     * 
     */
    modelStartDate?: string | null;
    /**
     * 
     */
    modelEndDate?: string | null;
    /**
     * 
     */
    firstRegistrationDate?: string | null;
    /**
     * 
     */
    firstRegistrationDateEs?: string | null;
    /**
     * 
     */
    co2?: string | null;
    /**
     * 
     */
    fuelCode?: number | null;
    /**
     * 
     */
    fuelType?: string | null;
    /**
     * 
     */
    vehicleTypeCode?: number | null;
    /**
     * 
     */
    vehicleType?: string | null;
    /**
     * 
     */
    fiscalPower?: string | null;
    /**
     * 
     */
    bodyTypeCode?: number | null;
    /**
     * 
     */
    bodyType?: string | null;
    /**
     * 
     */
    transmissionTypeCode?: string | null;
    /**
     * 
     */
    transmissionType?: string | null;
    /**
     * 
     */
    engineCapacityLiters?: string | null;
    /**
     * 
     */
    fuelSystemCode?: string | null;
    /**
     * 
     */
    fuelSystem?: string | null;
    /**
     * 
     */
    valves?: string | null;
    /**
     * 
     */
    powerKW?: string | null;
    /**
     * 
     */
    powerHP?: string | null;
    /**
     * 
     */
    vin?: string | null;
    /**
     * 
     */
    gearboxType?: string | null;
    /**
     * 
     */
    passengerCount?: string | null;
    /**
     * 
     */
    doorCount?: string | null;
    /**
     * 
     */
    weight?: string | null;
    /**
     * 
     */
    grossVehicleWeight?: string | null;
    /**
     * 
     */
    displacementCcm?: string | null;
    /**
     * 
     */
    cylinders?: string | null;
    /**
     * 
     */
    engineCode?: string | null;
    /**
     * 
     */
    platformCodes?: string | null;
    /**
     * 
     */
    environmentLabel?: string | null;
    /**
     * 
     */
    brandLogo?: string | null;
    /**
     * 
     */
    tires?: Array<VehicleTireSlotDto>;
}
/**
 * 
 * @export
 * @interface VehicleRecordResponse
 */
export interface VehicleRecordResponse {
    /**
     * 
     */
    id: string;
    /**
     * 
     */
    vehicle: VehicleDto;
    /**
     * 
     */
    createdAt: string;
    /**
     * True when at least one walk-around report exists.
     */
    hasReport: boolean;
    /**
     * True when the latest report has status=ready (PDF generated).
     */
    reportGenerated: boolean;
    /**
     * 
     */
    reportCount: number;
    /**
     * 
     */
    latestReport?: VehicleReportSummaryDto | null;
}
/**
 * Latest inspection-report snapshot attached to a vehicle list/get row.
 * @export
 * @interface VehicleReportSummaryDto
 */
export interface VehicleReportSummaryDto {
    /**
     * 
     */
    reportId: string;
    /**
     * 
     */
    status: string;
    /**
     * True when the PDF pipeline finished (status=ready).
     */
    reportGenerated: boolean;
    /**
     * 
     */
    pdfReady: boolean;
    /**
     * 
     */
    emailSent: boolean;
    /**
     * 
     */
    canGenerateReport: boolean;
    /**
     * 
     */
    videoUploaded: boolean;
    /**
     * 
     */
    videoUrl?: string | null;
    /**
     * 
     */
    kilometers?: number | null;
    /**
     * 
     */
    findingsCount: number;
    /**
     * 
     */
    emailTo?: string | null;
    /**
     * 
     */
    error?: string | null;
    /**
     * 
     */
    createdAt: string;
    /**
     * 
     */
    updatedAt: string;
}
/**
 * Recognition stub / fitted size for one wheel position.
 * @export
 * @interface VehicleTireSlotDto
 */
export interface VehicleTireSlotDto {
    /**
     * 
     */
    tyreId: string;
    /**
     * FRONT_LEFT | FRONT_RIGHT | REAR_LEFT | REAR_RIGHT | SPARE
     */
    position: string;
    /**
     * Size string when known, e.g. 225/45R17
     */
    name?: string | null;
    /**
     * 
     */
    width?: number | null;
    /**
     * Aspect ratio (e.g. 45 in 225/45R17)
     */
    height?: number | null;
    /**
     * Rim diameter in inches
     */
    diameter?: number | null;
    /**
     * 
     */
    loadIndex?: number | null;
    /**
     * 
     */
    speedIndex?: string | null;
}
