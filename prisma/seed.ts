import { PrismaClient, type Prisma } from "../generate/admin/client";
import { PrismaPg } from "@prisma/adapter-pg";
import bcrypt from "bcryptjs";
import dotenv from "dotenv";
import { RECOMMENDED_PLANS } from "../src/constants/planFeatures";
dotenv.config();

const connectionString =
  process.env.DATABASE_URL ;

const adapter = new PrismaPg(
  { connectionString },
  { schema: "admin" }
);
const prisma = new PrismaClient({ adapter });

export const seed = async () => {
  console.log("Seeding Gyment admin database...");
  const salt = await bcrypt.genSalt(12);
  const seedPassword = process.env.SEED_ADMIN_PASSWORD || "";
  if (!seedPassword || seedPassword.length < 8) {
    throw new Error("Set SEED_ADMIN_PASSWORD (min 8 characters) in .env before seeding.");
  }
  const passwordHash = await bcrypt.hash(seedPassword, salt);

  const superAdmins = [
    {
      email: "vijaysudhakar434@gmail.com",
      name: "Vijay",
      mobile: "8667096760",
      passwordHash,
    }
  ];

  for (const admin of superAdmins) {
    await prisma.superAdmin.upsert({
      where: { email: admin.email },
      update: {},
      create: {
        email: admin.email,
        name: admin.name,
        mobile: admin.mobile,
        passwordHash: admin.passwordHash,
        isActive: true,
      },
    });
    console.log(`✓ SuperAdmin seeded: ${admin.email}`);
  }

  const resetPlans = process.argv.includes("--reset-plans");
  const plans = [
    {
      name: "Starter",
      sortOrder: 1,
      description: "For small studios run from the front desk.",
      monthlyPrice: 499,
      yearlyPrice: 4990,
      features: RECOMMENDED_PLANS.starter,
    },
    {
      name: "Growth",
      sortOrder: 2,
      description: "Adds the member app, QR check-in and trainer workouts.",
      monthlyPrice: 999,
      yearlyPrice: 9990,
      features: RECOMMENDED_PLANS.growth,
    },
    {
      name: "Pro",
      sortOrder: 3,
      description: "Everything, with advanced analytics, branding and no limits.",
      monthlyPrice: 1499,
      yearlyPrice: 14990,
      features: RECOMMENDED_PLANS.pro,
    },
  ];

  for (const plan of plans) {
    const data = {
      description: plan.description,
      monthlyPrice: plan.monthlyPrice,
      yearlyPrice: plan.yearlyPrice,
      features: plan.features as unknown as Prisma.InputJsonValue,
      sortOrder: plan.sortOrder,
      isActive: true,
    };
    const existing = await prisma.plan.findUnique({ where: { name: plan.name }, select: { id: true, features: true } });
    if (!existing) {
      await prisma.plan.create({ data: { name: plan.name, ...data } });
      console.log(`✓ Plan created: ${plan.name}`);
    } else if (resetPlans) {
      await prisma.plan.update({ where: { id: existing.id }, data });
      console.log(`✓ Plan reset to defaults: ${plan.name}`);
    } else {
      // add features introduced since this plan was saved (keeps the super admin's own choices)
      const stored = (existing.features ?? {}) as { enabledFeatures?: Record<string, boolean> };
      const have = stored.enabledFeatures ?? {};
      const added = Object.entries(plan.features.enabledFeatures).filter(([k]) => !(k in have));
      if (added.length) {
        const features = { ...stored, enabledFeatures: { ...have, ...Object.fromEntries(added) } };
        await prisma.plan.update({ where: { id: existing.id }, data: { features: features as unknown as Prisma.InputJsonValue } });
        console.log(`✓ Plan ${plan.name}: added new features ${added.map(([k, v]) => `${k}=${v ? 'on' : 'off'}`).join(', ')}`);
      } else {
        console.log(`• Plan exists, left unchanged: ${plan.name} (use --reset-plans to overwrite)`);
      }
    }
  }

  // Seed default platform config
  await prisma.platformConfig.upsert({
    where: { key: "platform" },
    update: {},
    create: {
      key: "platform",
      platformName: "Gyment",
      currency: "INR",
      defaultTimezone: "Asia/Kolkata",
      supportEmail: "vijaysudhakar434@gmail.com",
      supportPhone: "+918667096760",
      maintenanceMode: false,
    },
  });
  console.log("✓ Platform config seeded.");


  console.log("\n==================================================");
  console.log("Gyment Database Seeding Completed Successfully!");
  console.log("==================================================");
};

seed()
  .catch((e) => {
    console.error("Seeding failed with error:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
