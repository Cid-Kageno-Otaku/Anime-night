package anime.moonnight.app.ui.theme

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.runtime.Composable

private val MoonColors = darkColorScheme(
    primary = MoonPurple,
    secondary = MoonBlue,
    tertiary = AccentPink,
    background = Night,
    surface = SurfaceNight,
    surfaceVariant = SurfaceElevated,
    onPrimary = Night,
    onBackground = TextPrimary,
    onSurface = TextPrimary,
    onSurfaceVariant = TextMuted
)

@Composable
fun MoonNightTheme(content: @Composable () -> Unit) {
    MaterialTheme(
        colorScheme = MoonColors,
        typography = MaterialTheme.typography,
        content = content
    )
}
