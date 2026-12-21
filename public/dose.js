// One repeated exposure interval per exposure day, mass in µg.
export function add(c, rate, hours, daysPerYear, years, averagingDays, kg) {
  if (
    ![c, rate, hours, daysPerYear, years, averagingDays, kg].every(
      Number.isFinite,
    ) ||
    c < 0 ||
    rate <= 0 ||
    hours <= 0 ||
    hours > 24 ||
    daysPerYear <= 0 ||
    daysPerYear > 365 ||
    years <= 0 ||
    averagingDays <= 0 ||
    kg <= 0
  )
    throw RangeError('Invalid scenario')
  return (c * rate * hours * daysPerYear * years) / (kg * averagingDays)
}

// One identical interval each day for one year. Demo only.
export function annualScenario(pm25, rate, hours, kg) {
  return add(pm25, rate, hours, 365, 1, 365, kg)
}
