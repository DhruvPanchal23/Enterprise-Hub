import { Router, type IRouter } from "express";
import healthRouter from "./health";
import employeesRouter from "./employees";
import departmentsRouter from "./departments";
import branchesRouter from "./branches";
import payrollRouter from "./payroll";
import attendanceRouter from "./attendance";
import workflowsRouter from "./workflows";
import dashboardRouter from "./dashboard";

const router: IRouter = Router();

router.use(healthRouter);
router.use(employeesRouter);
router.use(departmentsRouter);
router.use(branchesRouter);
router.use(payrollRouter);
router.use(attendanceRouter);
router.use(workflowsRouter);
router.use(dashboardRouter);

export default router;
