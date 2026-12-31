/**
 * SmartBite - Standalone Java Nutrition & Fitness Utility Module
 *
 * Implements standard informational formulas (Mifflin-St Jeor BMR, activity TDEE,
 * and goal-based calorie/macro guidelines). Note: Calculated targets are educational
 * estimates only and are NOT medical prescriptions.
 *
 * Compile:
 *   javac java/NutritionCalculator.java
 *
 * Usage examples:
 *   java -cp java NutritionCalculator targets 24 172 68 male muscle_building moderate
 *   java -cp java NutritionCalculator meal 520 34 48 16 7 2
 */
public class NutritionCalculator {

    public static double calculateBMR(int age, double heightCm, double weightKg, String gender) {
        double base = (10.0 * weightKg) + (6.25 * heightCm) - (5.0 * age);
        if (gender != null && gender.equalsIgnoreCase("female")) {
            return base - 161.0;
        } else if (gender != null && gender.equalsIgnoreCase("male")) {
            return base + 5.0;
        }
        return base - 78.0; // neutral midpoint estimate
    }

    public static double getActivityMultiplier(String activityLevel) {
        if (activityLevel == null) return 1.375;
        switch (activityLevel.toLowerCase()) {
            case "sedentary":   return 1.2;
            case "light":       return 1.375;
            case "moderate":    return 1.55;
            case "active":      return 1.725;
            case "very_active": return 1.9;
            default:            return 1.375;
        }
    }

    public static int adjustCaloriesForGoal(double tdee, String goal) {
        if (goal == null) return (int) Math.round(tdee);
        switch (goal.toLowerCase()) {
            case "weight_loss":     return (int) Math.max(1200, Math.round(tdee - 450));
            case "weight_gain":     return (int) Math.round(tdee + 350);
            case "muscle_building": return (int) Math.round(tdee + 250);
            case "maintenance":     return (int) Math.round(tdee);
            case "general_fitness": return (int) Math.round(tdee - 100);
            default:                return (int) Math.round(tdee);
        }
    }

    public static int calculateProteinTargetGrams(double weightKg, String goal) {
        double factor = 1.4;
        if ("muscle_building".equalsIgnoreCase(goal)) factor = 1.8;
        else if ("weight_loss".equalsIgnoreCase(goal)) factor = 1.6;
        else if ("weight_gain".equalsIgnoreCase(goal)) factor = 1.6;
        else if ("general_fitness".equalsIgnoreCase(goal)) factor = 1.3;
        return (int) Math.max(45, Math.round(weightKg * factor));
    }

    public static void main(String[] args) {
        if (args.length < 1) {
            System.out.println("{\"error\":\"Usage: targets <age> <heightCm> <weightKg> <gender> <goal> <activity> | meal <cal> <protein> <carbs> <fats> <fibre> <qty>\"}");
            return;
        }

        if ("targets".equalsIgnoreCase(args[0]) && args.length >= 7) {
            int age = Integer.parseInt(args[1]);
            double heightCm = Double.parseDouble(args[2]);
            double weightKg = Double.parseDouble(args[3]);
            String gender = args[4];
            String goal = args[5];
            String activity = args[6];

            double bmr = calculateBMR(age, heightCm, weightKg, gender);
            double tdee = bmr * getActivityMultiplier(activity);
            int targetCalories = adjustCaloriesForGoal(tdee, goal);
            int targetProtein = calculateProteinTargetGrams(weightKg, goal);
            int targetFat = (int) Math.round((targetCalories * 0.27) / 9.0);
            int targetCarbs = (int) Math.max(50, Math.round((targetCalories - (targetProtein * 4.0) - (targetFat * 9.0)) / 4.0));
            int targetFibre = Math.max(22, (int) Math.round((targetCalories / 1000.0) * 14.0));

            System.out.printf(
                "{\"bmr\":%.0f,\"tdee\":%.0f,\"daily_calorie_target\":%d,\"daily_protein_target\":%d,\"daily_carb_target\":%d,\"daily_fat_target\":%d,\"daily_fibre_target\":%d,\"disclaimer\":\"Informational estimate only, not a medical prescription.\"}%n",
                bmr, tdee, targetCalories, targetProtein, targetCarbs, targetFat, targetFibre
            );
            return;
        }

        if ("meal".equalsIgnoreCase(args[0]) && args.length >= 7) {
            int cal = Integer.parseInt(args[1]);
            double protein = Double.parseDouble(args[2]);
            double carbs = Double.parseDouble(args[3]);
            double fats = Double.parseDouble(args[4]);
            double fibre = Double.parseDouble(args[5]);
            int qty = Integer.parseInt(args[6]);

            System.out.printf(
                "{\"calories\":%d,\"protein_g\":%.1f,\"carbs_g\":%.1f,\"fats_g\":%.1f,\"fibre_g\":%.1f}%n",
                cal * qty, protein * qty, carbs * qty, fats * qty, fibre * qty
            );
            return;
        }

        System.out.println("{\"error\":\"Invalid arguments\"}");
    }
}
