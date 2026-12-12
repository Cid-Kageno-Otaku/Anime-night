package anime.moonnight.app

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import anime.moonnight.app.ui.MoonNightApp
import anime.moonnight.app.ui.theme.MoonNightTheme

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        setContent {
            MoonNightTheme {
                MoonNightApp()
            }
        }
    }
}
